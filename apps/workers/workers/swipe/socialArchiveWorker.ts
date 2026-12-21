import { instagramCaptureTitle } from "@karakeep/shared/swipe/socialCapture";
import { and, asc, eq, gte, isNull, isNotNull, like, lt, or, sql } from "drizzle-orm";
import { db, type DB } from "@karakeep/db";
import { assets, AssetTypes, bookmarkLinks, bookmarks, swipeSocialArchives, swipeSocialCharges } from "@karakeep/db/schema";
import { getSocialConfig, type SocialConfig, newAssetId, QuotaService, saveAssetFromFile, silentDeleteAsset, triggerSearchReindex } from "@karakeep/shared-server";
import { canReserveSocial, instagramPostUrl, socialBackupWindow, SOCIAL_JOB_CAP_MICROS, SOCIAL_POST_LIMIT, utcMonth, type SocialMedia } from "@karakeep/shared/swipe/socialArchive";
import logger from "@karakeep/shared/logger";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { ArchiveError, awaitRun, downloadMedia, getMediaPlan, getRun, identifier, settledMicros, startRun } from "./apifyArchive";

// A ledger survives bookmark deletion. Each ambiguous charge keeps its full reservation.
export function claimSocialArchive(database: DB, config: Pick<SocialConfig,"owner"|"enabledAfter">, now = new Date()) {
  const month = utcMonth(now);
  const nextMonth = Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1);
  if (socialBackupWindow(now) || nextMonth - now.getTime() < 30 * 60_000) return null;
  return database.transaction(tx=>{
    // Never automatically retry a request interrupted by a process restart.
    tx.update(swipeSocialArchives).set({status:"uncertain",updatedAt:now}).where(and(eq(swipeSocialArchives.status,"running"),lt(swipeSocialArchives.updatedAt,new Date(now.getTime()-30*60_000)))).run();
    tx.update(swipeSocialCharges).set({finishedAt:now}).where(and(isNull(swipeSocialCharges.finishedAt),lt(swipeSocialCharges.claimedAt,new Date(now.getTime()-30*60_000)))).run();
    if (tx.select({id:swipeSocialCharges.id}).from(swipeSocialCharges).where(isNull(swipeSocialCharges.finishedAt)).limit(1).get()) return null;
    if (tx.select({id:swipeSocialArchives.bookmarkId}).from(swipeSocialArchives).where(eq(swipeSocialArchives.status,"running")).limit(1).get()) return null;
    const spent = tx.select({total:sql<number>`coalesce(sum(coalesce(${swipeSocialCharges.settledMicros}, ${swipeSocialCharges.reservedMicros})),0)`}).from(swipeSocialCharges).where(eq(swipeSocialCharges.month,month)).get()?.total ?? 0;
    if (!canReserveSocial(spent)) return null;
    const rows=tx.select({bookmarkId:bookmarks.id,url:bookmarkLinks.url,userId:bookmarks.userId,queuedUrl:swipeSocialArchives.url}).from(bookmarks)
      .innerJoin(bookmarkLinks,eq(bookmarkLinks.id,bookmarks.id))
      .leftJoin(swipeSocialArchives,eq(swipeSocialArchives.bookmarkId,bookmarks.id))
      .where(and(eq(bookmarks.userId,config.owner),eq(bookmarks.archived,false),or(and(eq(bookmarks.source,"web"),gte(bookmarks.dbCreatedAt,new Date(config.enabledAfter*1000)),isNull(swipeSocialArchives.bookmarkId)),eq(swipeSocialArchives.status,"pending")),or(...["instagram.com","www.instagram.com","instagr.am","www.instagr.am"].flatMap(host=>["p","reel","reels","tv"].flatMap(kind=>[like(bookmarkLinks.url,`https://${host}/${kind}/%`),like(bookmarkLinks.url,`https://${host}/%/${kind}/%`)])))))
      .orderBy(asc(bookmarks.dbCreatedAt),asc(bookmarks.id)).limit(50).all();
    // Mark malformed candidates as unavailable, rather than starving valid later items.
    for (const row of rows) {
      const canonical=instagramPostUrl(row.url);
      if (!canonical || (row.queuedUrl && row.queuedUrl!==canonical)) {
        tx.insert(swipeSocialArchives).values({bookmarkId:row.bookmarkId,url:row.url,status:"unavailable",updatedAt:now}).onConflictDoUpdate({target:swipeSocialArchives.bookmarkId,set:{status:"unavailable",updatedAt:now}}).run();
        continue;
      }
      const requestId=newAssetId();
      tx.insert(swipeSocialCharges).values({id:requestId,month,reservedMicros:SOCIAL_JOB_CAP_MICROS,claimedAt:now}).run();
      tx.insert(swipeSocialArchives).values({bookmarkId:row.bookmarkId,url:canonical,status:"running",requestId,updatedAt:now}).onConflictDoUpdate({target:swipeSocialArchives.bookmarkId,set:{status:"running",requestId,updatedAt:now}}).run();
      return {...row,url:canonical,requestId};
    }
    return null;
  },{behavior:"immediate"});
}
type Claim=NonNullable<ReturnType<typeof claimSocialArchive>>;
function stillOwns(claim:Claim) {
  const row=db.select({url:bookmarkLinks.url}).from(bookmarks).innerJoin(bookmarkLinks,eq(bookmarks.id,bookmarkLinks.id)).where(and(eq(bookmarks.id,claim.bookmarkId),eq(bookmarks.userId,claim.userId),eq(bookmarks.archived,false))).get();
  return !!row && instagramPostUrl(row.url)===claim.url;
}
async function processArchive(claim:Claim, config:SocialConfig, shutdown:AbortSignal) {
  // Entire job is bounded below the stale-claim threshold, even for many slides.
  const signal=AbortSignal.any([shutdown,AbortSignal.timeout(20*60_000)]);
  const dir=await mkdtemp(path.join(tmpdir(),"swipe-social-"));
  const saved:string[]=[];
  let attached=false, accepted=false, runSucceeded=false;
  try {
    const current=getSocialConfig();
    if (!current || current.owner!==claim.userId || current.token!==config.token || current.enabledAfter!==config.enabledAfter || !stillOwns(claim)) throw new ArchiveError("Archive disabled or bookmark changed");
    signal.throwIfAborted();
    accepted=true; // once POST is attempted, any ambiguous outcome is charged conservatively
    const started=await startRun(claim.url,config.token,signal);
    const runId=identifier(started.id);
    db.transaction(tx=>{
      tx.update(swipeSocialCharges).set({runId}).where(eq(swipeSocialCharges.id,claim.requestId)).run();
      tx.update(swipeSocialArchives).set({runId,updatedAt:new Date()}).where(and(eq(swipeSocialArchives.bookmarkId,claim.bookmarkId),eq(swipeSocialArchives.requestId,claim.requestId))).run();
    });
    const run=await awaitRun(runId,config.token,signal);
    runSucceeded=true;
    const plan=await getMediaPlan(run,claim.url,config.token,signal);
    const verified:(Omit<SocialMedia,"assetId"> & {ext:string; file:string})[]=[];
    let total=0;
    for (const [i,url] of plan.urls.entries()) {
      try {
        const file=path.join(dir,`${i}.bin`);
        const info=await downloadMedia(url,config.token,file,SOCIAL_POST_LIMIT-total,signal);
        if ((plan.type==="photo" && info.mime==="video/mp4") || ((plan.type==="reel"||plan.type==="video") && info.mime!=="video/mp4")) throw new ArchiveError("Unexpected media kind");
        verified.push({...info,file}); total+=info.bytes;
      } catch (error) {
        // Keep a verified prefix, but never report an incomplete carousel as archived.
        signal.throwIfAborted();
        if (!verified.length) throw error;
        break;
      }
    }
    if (!verified.length || !stillOwns(claim)) throw new ArchiveError("No verified media or bookmark changed");
    const approved=await QuotaService.checkStorageQuota(db,claim.userId,total);
    const media:SocialMedia[]=[];
    for (const [i,info] of verified.entries()) {
      signal.throwIfAborted();
      const assetId=newAssetId(); saved.push(assetId);
      const name=`instagram-${claim.url.split("/").at(-2)}-${i+1}.${info.ext}`;
      await saveAssetFromFile({userId:claim.userId,assetId,assetPath:info.file,metadata:{contentType:info.mime,fileName:name},quotaApproved:approved});
      media.push({assetId,mime:info.mime,width:info.width,height:info.height,audio:info.audio,bytes:info.bytes});
    }
    const complete=media.length===plan.urls.length;
    // Billing can lag run completion. The reconciliation pass reads final counters later.
    const billed=null;
    signal.throwIfAborted();
    db.transaction(tx=>{
      const row=tx.select({url:bookmarkLinks.url}).from(bookmarks).innerJoin(bookmarkLinks,eq(bookmarkLinks.id,bookmarks.id)).where(and(eq(bookmarks.id,claim.bookmarkId),eq(bookmarks.userId,claim.userId),eq(bookmarks.archived,false))).get();
      if(!row || instagramPostUrl(row.url)!==claim.url) throw new ArchiveError("Bookmark changed before storage");
      const changed=tx.update(swipeSocialArchives).set({status:complete?"archived":"partial",creator:plan.creator,caption:plan.caption,publishedAt:plan.publishedAt,media,updatedAt:new Date()}).where(and(eq(swipeSocialArchives.bookmarkId,claim.bookmarkId),eq(swipeSocialArchives.requestId,claim.requestId),eq(swipeSocialArchives.status,"running"))).run().changes;
      if(changed!==1) throw new ArchiveError("Archive request changed");
      tx.update(bookmarkLinks).set({title:instagramCaptureTitle(claim.url,plan.creator, String(plan.type)), ...(plan.caption ? {description:plan.caption} : {}), ...(plan.creator ? {author:plan.creator} : {})}).where(eq(bookmarkLinks.id,claim.bookmarkId)).run();
      for(const [i,m] of media.entries()) tx.insert(assets).values({id:m.assetId,bookmarkId:claim.bookmarkId,userId:claim.userId,assetType:AssetTypes.USER_UPLOADED,contentType:m.mime,size:m.bytes,fileName:`instagram-${claim.url.split("/").at(-2)}-${i+1}.${verified[i].ext}`}).run();
      tx.update(swipeSocialCharges).set({settledMicros:billed,finishedAt:new Date()}).where(eq(swipeSocialCharges.id,claim.requestId)).run();
    },{behavior:"immediate"});
    attached=true;
    try { await triggerSearchReindex(claim.bookmarkId,{groupId:claim.userId}); } catch { logger.warn("Instagram archive saved; search reindex deferred"); }
    logger.info(`Swipe Instagram archive ${complete?"completed":"partial"}`);
  } catch {
    // Never log tokens, remote URLs, response bodies, captions or provider error strings.
    db.transaction(tx=>{
      tx.update(swipeSocialArchives).set({status:accepted&&!runSucceeded?"uncertain":"unavailable",updatedAt:new Date()}).where(and(eq(swipeSocialArchives.bookmarkId,claim.bookmarkId),eq(swipeSocialArchives.requestId,claim.requestId),eq(swipeSocialArchives.status,"running"))).run();
      tx.update(swipeSocialCharges).set({finishedAt:new Date(),...(!accepted?{settledMicros:0}:{})}).where(eq(swipeSocialCharges.id,claim.requestId)).run();
    });
    logger.warn("Swipe Instagram archive did not complete; no automatic retry");
  } finally {
    if(!attached) for(const id of saved) await silentDeleteAsset(claim.userId,id);
    await rm(dir,{recursive:true,force:true}).catch(()=>{});
  }
}
// GET-only reconciliation; no new Actor runs. Recheck each eligible row once per five minutes
// until counters match all stored media, then release its unused reservation.
const lastBillingCheck=new Map<string,number>();
const reconciledBilling=new Set<string>();
export async function reconcileSocialCharges(database:DB,config:SocialConfig,signal:AbortSignal,now=new Date(),readRun=getRun){
  if(socialBackupWindow(now))return;
  const rows=database.select({id:swipeSocialCharges.id,runId:swipeSocialCharges.runId,media:swipeSocialArchives.media}).from(swipeSocialCharges)
    .innerJoin(swipeSocialArchives,eq(swipeSocialArchives.requestId,swipeSocialCharges.id))
    .innerJoin(bookmarks,eq(bookmarks.id,swipeSocialArchives.bookmarkId))
    .where(and(eq(bookmarks.userId,config.owner),eq(swipeSocialArchives.status,"archived"),eq(swipeSocialCharges.month,utcMonth(now)),isNotNull(swipeSocialCharges.runId),lt(swipeSocialCharges.finishedAt,new Date(now.getTime()-120000))))
    .orderBy(asc(swipeSocialCharges.claimedAt)).all();
  const active=new Set(rows.map(row=>row.id));
  for(const key of lastBillingCheck.keys())if(!active.has(key)){lastBillingCheck.delete(key);reconciledBilling.delete(key);}
  for(const row of rows.filter(r=>!reconciledBilling.has(r.id)&&(!lastBillingCheck.has(r.id)||now.getTime()-(lastBillingCheck.get(r.id)??0)>=300000)).slice(0,5)){
    if(signal.aborted)return;
    lastBillingCheck.set(row.id,now.getTime());
    if(!row.runId||!row.media?.length)continue;
    try{
      const billed=settledMicros(await readRun(row.runId,config.token,signal),row.media);
      if(billed!==null){database.update(swipeSocialCharges).set({settledMicros:billed}).where(and(eq(swipeSocialCharges.id,row.id),eq(swipeSocialCharges.runId,row.runId))).run();reconciledBilling.add(row.id);}
    }catch{/* provider unavailable: retain reservation, never dispatch another extraction */}
  }
}
export async function runSocialArchives(signal:AbortSignal) {
  while(!signal.aborted) {
    try {
      const config=getSocialConfig();
      if(config) {
        await reconcileSocialCharges(db,config,signal);
        const claim=claimSocialArchive(db,config);
        if(claim) await processArchive(claim,config,signal);
      }
    } catch { logger.warn("Swipe Instagram archive worker paused until next poll"); }
    try {await delay(30_000,undefined,{signal});} catch {return;}
  }
}
