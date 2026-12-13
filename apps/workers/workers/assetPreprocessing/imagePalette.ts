import { eq } from 'drizzle-orm';
import { db } from '@karakeep/db';
import { bookmarkAssets, swipeImagePalettes } from '@karakeep/db/schema';
import { PALETTE_VERSION } from '@karakeep/shared/swipe/palette';
import { paletteFromImage } from './paletteFromImage';

/** The pixel work stays inside the existing preprocessing worker. */
export async function saveImagePalette(bookmarkId: string, assetId: string, image: Buffer, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const existing = await db.select().from(swipeImagePalettes).where(eq(swipeImagePalettes.bookmarkId, bookmarkId));
  if (existing[0]?.assetId === assetId && existing[0].algorithmVersion === PALETTE_VERSION) return;
  const colors = await paletteFromImage(image);
  signal.throwIfAborted();
  // Check the asset again inside the transaction to avoid saving a stale palette.
  db.transaction(tx => {
    const current = tx.select({assetId:bookmarkAssets.assetId,assetType:bookmarkAssets.assetType}).from(bookmarkAssets).where(eq(bookmarkAssets.id,bookmarkId)).get();
    if (current?.assetId !== assetId || current.assetType !== 'image') return;
    tx.insert(swipeImagePalettes).values({bookmarkId,assetId,algorithmVersion:PALETTE_VERSION,colors})
      .onConflictDoUpdate({target:swipeImagePalettes.bookmarkId,set:{assetId,algorithmVersion:PALETTE_VERSION,colors}}).run();
  });
}
