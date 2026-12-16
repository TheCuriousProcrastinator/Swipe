import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { DB } from "@karakeep/db";
import { assets, bookmarkAssets, bookmarks, swipeSourceDiscovery, swipeSourceRequests, users } from "@karakeep/db/schema";
import { SOURCE_MONTH_LIMIT, sourceMonth, type SourceEvidence } from "@karakeep/shared/swipe/sourceDiscovery";
import { parseNativeResult, publicResearchQuery, researchExpired, type Research, type ResearchEvidence, type ResearchView } from "@karakeep/shared/swipe/sourceResearch";
import serverConfig from "@karakeep/shared/config";
type Access=Pick<DB,"select"|"insert"|"update">;
type Row=typeof swipeSourceDiscovery.$inferSelect;
const blank=():SourceEvidence=>({labels:[],candidates:[],fullMatches:0,partialMatches:0});
function research(row:Row|null|undefined):Research|undefined{return (row?.evidence as ResearchEvidence|null)?.research;}
function permitted(database:Access,owner:string){
 if(serverConfig.demoMode||serverConfig.degradedMode)return false;
 const accounts=database.select({id:users.id}).from(users).limit(2).all();
 return accounts.length===1&&accounts[0]?.id===owner;
}
function image(database:Access,owner:string,id:string){
 return database.select({assetId:bookmarkAssets.assetId,archived:bookmarks.archived}).from(bookmarks).innerJoin(bookmarkAssets,eq(bookmarks.id,bookmarkAssets.id)).innerJoin(assets,and(eq(assets.id,bookmarkAssets.assetId),eq(assets.userId,owner),eq(assets.bookmarkId,bookmarks.id))).where(and(eq(bookmarks.userId,owner),eq(bookmarks.id,id),eq(bookmarkAssets.assetType,"image"))).get();
}
function usage(database:Access,now:Date){return database.select({n:sql<number>`count(*)`}).from(swipeSourceRequests).where(eq(swipeSourceRequests.month,sourceMonth(now))).get()?.n??0;}
function rowFor(database:Access,id:string){return database.select().from(swipeSourceDiscovery).where(eq(swipeSourceDiscovery.bookmarkId,id)).get();}
function active(database:Access){return database.select().from(swipeSourceDiscovery).where(eq(swipeSourceDiscovery.status,"running")).all();}
function current(database:Access,row:Row,r:Research){const item=image(database,r.owner,row.bookmarkId);return permitted(database,r.owner)&&!!item&&!item.archived&&item.assetId===row.assetId;}
function writePhase(database:Access,row:Row,r:Research,now:Date){
 const evidence:ResearchEvidence={...(row.evidence??blank()),research:r};
 return database.update(swipeSourceDiscovery).set({status:r.phase==="success"?"success":r.phase==="uncertain"?"uncertain":"running",evidence,updatedAt:now}).where(and(eq(swipeSourceDiscovery.bookmarkId,row.bookmarkId),eq(swipeSourceDiscovery.requestId,row.requestId),eq(swipeSourceDiscovery.assetId,row.assetId))).run().changes===1;
}
function live(row:Row,now:Date){const r=research(row);return r?(r.phase==="queued"||r.phase==="running")&&!researchExpired(r.phase,row.updatedAt,now):now.getTime()-row.updatedAt.getTime()<=120_000;}
export function sourceResearchView(database:DB,owner:string,id:string,now=new Date()):ResearchView|null{
 const item=image(database,owner,id);if(!item)return null;
 const enabled=permitted(database,owner)&&!item.archived;
 const found=rowFor(database,id); const row=found?.assetId===item.assetId?found:null; const r=research(row);
 if(r&&r.owner!==owner)return {enabled:false,used:0,limit:SOURCE_MONTH_LIMIT,status:"ready",legacy:null,result:null};
 const e=row?.evidence; const legacy=e&&(e.labels.length||e.candidates.length||e.fullMatches||e.partialMatches)?{labels:e.labels,candidates:e.candidates,fullMatches:e.fullMatches,partialMatches:e.partialMatches}:null;
 return {enabled,used:enabled?usage(database,now):0,limit:SOURCE_MONTH_LIMIT,status:r?(researchExpired(r.phase,row!.updatedAt,now)?"uncertain":r.phase):"ready",legacy,result:r?.phase==="success"?r.result??null:null};
}
export function queueSourceResearch(database:DB,owner:string,id:string,assetId:string,value:unknown,now=new Date()){
 const q=publicResearchQuery(value);if(!q)return "invalid";
 return database.transaction(tx=>{
  if(!permitted(tx,owner))return "disabled";
  const item=image(tx,owner,id);if(!item||item.archived||item.assetId!==assetId)return "changed";
  const previous=rowFor(tx,id);if(previous?.assetId===assetId&&research(previous))return "exists";
  if(active(tx).some(row=>live(row,now)))return "busy";
  if(usage(tx,now)>=SOURCE_MONTH_LIMIT)return "limit";
  const requestId=randomUUID();
  const old=previous?.assetId===assetId&&previous.status==="success"?previous.evidence:null;
  const evidence:ResearchEvidence={...(old??blank()),research:{owner,query:q,phase:"queued"}};
  tx.insert(swipeSourceRequests).values({id:requestId,month:sourceMonth(now),createdAt:now}).run();
  const next={bookmarkId:id,assetId,requestId,status:"running" as const,evidence,updatedAt:now};
  tx.insert(swipeSourceDiscovery).values(next).onConflictDoUpdate({target:swipeSourceDiscovery.bookmarkId,set:next}).run();
  return "queued";
 },{behavior:"immediate"});
}
export function pendingSourceResearch(database:DB,now=new Date()){
 return active(database).some(row=>{const r=research(row);return r?.phase==="queued"&&!researchExpired(r.phase,row.updatedAt,now);});
}
export function claimSourceResearch(database:DB,now=new Date()){
 return database.transaction(tx=>{
  const rows=active(tx);
  if(rows.some(row=>{const r=research(row);return r?.phase==="running"&&live(row,now);}))return null;
  for(const row of rows){const r=research(row);if(!r)continue;
   if(researchExpired(r.phase,row.updatedAt,now)||!current(tx,row,r)){writePhase(tx,row,{...r,phase:"uncertain"},now);continue;}
   if(r.phase!=="queued")continue;
   if(!writePhase(tx,row,{...r,phase:"running"},now))return null;
   return {requestId:row.requestId,query:r.query};
  }return null;
 },{behavior:"immediate"});
}
function byRequest(database:Access,id:string){return database.select().from(swipeSourceDiscovery).where(eq(swipeSourceDiscovery.requestId,id)).get();}
export function currentSourceResearch(database:Access,id:string,now=new Date()){
 const row=byRequest(database,id),r=research(row);return !!row&&!!r&&row.status==="running"&&r.phase==="running"&&!researchExpired(r.phase,row.updatedAt,now)&&current(database,row,r);
}
export function finishSourceResearch(database:DB,id:string,outcome:"success"|"uncertain",value:unknown,now=new Date()){
 const result=outcome==="success"?parseNativeResult(value):undefined;
 return database.transaction(tx=>{
  const row=byRequest(tx,id),r=research(row);if(!row||!r||row.status!=="running"||r.phase!=="running")return false;
  if(!currentSourceResearch(tx,id,now)){writePhase(tx,row,{...r,phase:"uncertain"},now);return false;}
  return writePhase(tx,row,{...r,phase:outcome,...(result?{result}:{})},now);
 },{behavior:"immediate"});
}
