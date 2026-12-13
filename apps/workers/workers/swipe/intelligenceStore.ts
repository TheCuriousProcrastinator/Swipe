import {and, eq, desc, isNull, or, ne, sql} from 'drizzle-orm';
import {db} from '@karakeep/db';
import {bookmarks, bookmarkAssets, swipeImageIntelligence as intelligence, users} from '@karakeep/db/schema';
import {INTELLIGENCE_MODEL, INTELLIGENCE_PROMPT_VERSION, parseIntelligence} from '@karakeep/shared/swipe/intelligence';
import {randomUUID} from 'node:crypto';

// Durable queue; an existing revision is never automatically retried, including interrupted jobs.
export function enqueueImageIntelligence(bookmarkId:string, assetId:string) {
  return db.transaction(tx=>{
    const a=tx.select().from(bookmarkAssets).where(eq(bookmarkAssets.id,bookmarkId)).get();
    if(!a||a.assetType!=='image'||a.assetId!==assetId) return false;
    const old=tx.select().from(intelligence).where(eq(intelligence.bookmarkId,bookmarkId)).get();
    if(old?.assetId===assetId) return false;
    const value={bookmarkId,assetId,model:INTELLIGENCE_MODEL,promptVersion:INTELLIGENCE_PROMPT_VERSION,status:'pending' as const,requestId:null,result:null,error:null,manualRequested:false,updatedAt:new Date()};
    tx.insert(intelligence).values(value).onConflictDoUpdate({target:intelligence.bookmarkId,set:value}).run();
    return true;
  });
}
export function enqueueRecentImage() {
  const a=db.select({id:bookmarks.id,assetId:bookmarkAssets.assetId}).from(bookmarks)
    .innerJoin(bookmarkAssets,eq(bookmarkAssets.id,bookmarks.id))
    .leftJoin(intelligence,eq(intelligence.bookmarkId,bookmarks.id))
    .where(and(eq(bookmarks.archived,false),eq(bookmarkAssets.assetType,'image'),or(isNull(intelligence.bookmarkId),ne(intelligence.assetId,bookmarkAssets.assetId))))
    .orderBy(desc(bookmarks.createdAt),desc(bookmarks.id)).limit(1).get();
  if(a) enqueueImageIntelligence(a.id,a.assetId);
  return a?.id??null;
}
export function claimImage(automatic=false) {
  return db.transaction(tx=>{
    const a=tx.select({bookmarkId:intelligence.bookmarkId,assetId:intelligence.assetId,userId:bookmarks.userId}).from(intelligence)
      .innerJoin(bookmarks,eq(bookmarks.id,intelligence.bookmarkId))
      .innerJoin(bookmarkAssets,and(eq(bookmarkAssets.id,intelligence.bookmarkId),eq(bookmarkAssets.assetId,intelligence.assetId)))
      .leftJoin(users,eq(users.id,bookmarks.userId))
      .where(and(eq(intelligence.status,'pending'),eq(bookmarks.archived,false),eq(bookmarkAssets.assetType,'image'),automatic ? or(eq(users.swipeAutoImageAnalysis,true),eq(intelligence.manualRequested,true)) : undefined))
      .orderBy(sql`${intelligence.manualRequested} desc`,intelligence.updatedAt,intelligence.bookmarkId).limit(1).get();
    if(!a) return null;
    const requestId=randomUUID();
    const changes=tx.update(intelligence).set({status:'running',requestId,updatedAt:new Date()})
      .where(and(eq(intelligence.bookmarkId,a.bookmarkId),eq(intelligence.assetId,a.assetId),eq(intelligence.status,'pending'))).run().changes;
    return changes===1?{...a,requestId}:null;
  });
}
export function finishImage(requestId:string, outcome:'success'|'failure'|'uncertain'|'pending', data:unknown){
  return db.transaction(tx=>{
    const old=tx.select().from(intelligence).where(and(eq(intelligence.requestId,requestId),eq(intelligence.status,'running'))).get();
    if(!old) return false;
    const a=tx.select().from(bookmarkAssets).where(eq(bookmarkAssets.id,old.bookmarkId)).get();
    if(!a||a.assetId!==old.assetId||a.assetType!=='image') return false;
    const result=outcome==='success'?parseIntelligence(data):null;
    const error=outcome==='failure'||outcome==='uncertain'?String(data).slice(0,200):null;
    return tx.update(intelligence).set({status:outcome,result,error,requestId:outcome==='pending'?null:requestId,manualRequested:outcome==='pending'?old.manualRequested:false,updatedAt:new Date()})
      .where(and(eq(intelligence.bookmarkId,old.bookmarkId),eq(intelligence.requestId,requestId),eq(intelligence.status,'running'))).run().changes===1;
  });
}
export function retryImage(bookmarkId:string){
  return db.transaction(tx=>{
    const old=tx.select().from(intelligence).where(eq(intelligence.bookmarkId,bookmarkId)).get();
    if(!old||!['failure','uncertain','running'].includes(old.status)) return false;
    const a=tx.select().from(bookmarkAssets).where(eq(bookmarkAssets.id,bookmarkId)).get();
    if(!a||a.assetType!=='image'||a.assetId!==old.assetId) return false;
    return tx.update(intelligence).set({status:'pending',requestId:null,error:null,updatedAt:new Date()}).where(eq(intelligence.bookmarkId,bookmarkId)).run().changes===1;
  });
}
export function intelligenceStatus(){
  return db.select({bookmarkId:intelligence.bookmarkId,status:intelligence.status,error:intelligence.error,model:intelligence.model,updatedAt:intelligence.updatedAt}).from(intelligence).orderBy(desc(intelligence.updatedAt)).all();
}
