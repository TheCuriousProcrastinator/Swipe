import { and, eq, ne, isNotNull } from "drizzle-orm";
import type { DB } from "@karakeep/db";
import { assets, bookmarkAssets, bookmarks, AssetTypes } from "@karakeep/db/schema";
import { swipeFingerprintDistance } from "@karakeep/shared-server";

export function findSwipeVisualDuplicates(db: DB, userId: string, assetId: string) {
  const source = db.select({ hash: assets.swipeVisualHash, sha: assets.swipeSha256 }).from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.userId, userId))).get();
  if (!source?.hash || !/^[0-9a-f]{16}$/.test(source.hash)) return [];
  const hash = source.hash;
  return db.select({ bookmarkId: bookmarks.id, hash: assets.swipeVisualHash, sha: assets.swipeSha256 })
    .from(assets).innerJoin(bookmarkAssets, eq(bookmarkAssets.assetId, assets.id))
    .innerJoin(bookmarks, eq(bookmarks.id, bookmarkAssets.id))
    .where(and(eq(assets.userId, userId), eq(bookmarks.userId, userId),
      eq(assets.assetType, AssetTypes.BOOKMARK_ASSET), ne(assets.id, assetId),
      isNotNull(assets.swipeVisualHash))).all()
    .filter(row => /^[0-9a-f]{16}$/.test(row.hash ?? "") && !(source.sha && row.sha === source.sha))
    .map(row => ({ bookmarkId: row.bookmarkId, distance: swipeFingerprintDistance(hash, row.hash!) }))
    .filter(row => row.distance <= 4)
    .sort((a, b) => a.distance - b.distance || a.bookmarkId.localeCompare(b.bookmarkId)).slice(0, 10);
}
