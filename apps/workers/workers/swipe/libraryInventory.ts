import {and,eq} from 'drizzle-orm';
import {db} from '@karakeep/db';
import {bookmarks,bookmarkAssets,swipeImageIntelligence as intelligence,swipeImagePalettes as palettes,users} from '@karakeep/db/schema';
import {PALETTE_VERSION} from '@karakeep/shared/swipe/palette';

export function libraryInventory(){
  const rows=db.select({id:bookmarks.id,userId:bookmarks.userId,archived:bookmarks.archived,palette:palettes.bookmarkId,status:intelligence.status,manualRequested:intelligence.manualRequested,enabled:users.swipeAutoImageAnalysis}).from(bookmarks)
    .innerJoin(bookmarkAssets,eq(bookmarkAssets.id,bookmarks.id))
    .leftJoin(users,eq(users.id,bookmarks.userId))
    .leftJoin(palettes,and(eq(palettes.bookmarkId,bookmarks.id),eq(palettes.assetId,bookmarkAssets.assetId),eq(palettes.algorithmVersion,PALETTE_VERSION)))
    .leftJoin(intelligence,and(eq(intelligence.bookmarkId,bookmarks.id),eq(intelligence.assetId,bookmarkAssets.assetId)))
    .where(eq(bookmarkAssets.assetType,'image')).orderBy(bookmarks.createdAt,bookmarks.id).all();
  const active=rows.filter(r=>!r.archived);
  return {images:rows.length,archived:rows.length-active.length,palettesReady:rows.filter(r=>r.palette!==null).length,missingPalettes:rows.filter(r=>r.palette===null).map(r=>r.id),
    activeOwners:new Set(active.map(r=>r.userId)).size,
    automaticEnabled:active.length>0 && new Set(active.map(r=>r.userId)).size===1 && active.every(r=>r.enabled===true),
    manualEligible:active.filter(r=>r.status==='pending'&&r.manualRequested===true).length,
    activeEligible:active.filter(r=>r.status===null||r.status==='pending').length,
    activeRunning:active.filter(r=>r.status==='running').length,
    activeAnalyzed:active.filter(r=>r.status==='success').length,
    activeFailed:active.filter(r=>r.status==='failure'||r.status==='uncertain').length};
}

// Verify the exact claimed revision and its owner immediately before cloud dispatch.
export function automaticRequestAllowed(requestId:string){
  if (libraryInventory().activeOwners!==1) return false;
  const row=db.select({enabled:users.swipeAutoImageAnalysis,manualRequested:intelligence.manualRequested}).from(intelligence)
    .innerJoin(bookmarks,eq(bookmarks.id,intelligence.bookmarkId))
    .innerJoin(bookmarkAssets,and(eq(bookmarkAssets.id,bookmarks.id),eq(bookmarkAssets.assetId,intelligence.assetId)))
    .innerJoin(users,eq(users.id,bookmarks.userId))
    .where(and(eq(intelligence.requestId,requestId),eq(intelligence.status,'running'),eq(bookmarks.archived,false),eq(bookmarkAssets.assetType,'image'))).get();
  return row?.enabled===true || row?.manualRequested===true;
}
