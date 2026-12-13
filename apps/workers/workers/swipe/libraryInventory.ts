import {and,eq} from 'drizzle-orm';
import {db} from '@karakeep/db';
import {bookmarks,bookmarkAssets,swipeImageIntelligence as intelligence,swipeImagePalettes as palettes} from '@karakeep/db/schema';
import {PALETTE_VERSION} from '@karakeep/shared/swipe/palette';

export function libraryInventory(){
  const rows=db.select({id:bookmarks.id,userId:bookmarks.userId,archived:bookmarks.archived,palette:palettes.bookmarkId,status:intelligence.status}).from(bookmarks)
    .innerJoin(bookmarkAssets,eq(bookmarkAssets.id,bookmarks.id))
    .leftJoin(palettes,and(eq(palettes.bookmarkId,bookmarks.id),eq(palettes.assetId,bookmarkAssets.assetId),eq(palettes.algorithmVersion,PALETTE_VERSION)))
    .leftJoin(intelligence,and(eq(intelligence.bookmarkId,bookmarks.id),eq(intelligence.assetId,bookmarkAssets.assetId)))
    .where(eq(bookmarkAssets.assetType,'image')).orderBy(bookmarks.createdAt,bookmarks.id).all();
  const active=rows.filter(r=>!r.archived);
  return {images:rows.length,archived:rows.length-active.length,palettesReady:rows.filter(r=>r.palette!==null).length,missingPalettes:rows.filter(r=>r.palette===null).map(r=>r.id),
    activeOwners:new Set(active.map(r=>r.userId)).size,
    activeEligible:active.filter(r=>r.status===null||r.status==='pending').length,
    activeRunning:active.filter(r=>r.status==='running').length,
    activeAnalyzed:active.filter(r=>r.status==='success').length,
    activeFailed:active.filter(r=>r.status==='failure'||r.status==='uncertain').length};
}
