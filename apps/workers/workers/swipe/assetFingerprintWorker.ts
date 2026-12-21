import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { and, asc, eq, gt, isNull, or } from "drizzle-orm";
import { db, type DB } from "@karakeep/db";
import { assets, AssetTypes, bookmarkAssets, bookmarks } from "@karakeep/db/schema";
import { createAssetReadStream, swipeImageFingerprint } from "@karakeep/shared-server";
import logger from "@karakeep/shared/logger";

export async function fingerprintStream(stream: AsyncIterable<Buffer | string>, signal: AbortSignal) {
  const hash = createHash("sha256");
  for await (const chunk of stream) {
    signal.throwIfAborted();
    hash.update(chunk);
  }
  signal.throwIfAborted();
  return hash.digest("hex");
}

export async function fingerprintBatch(database: DB, cursor: string, signal: AbortSignal, open = createAssetReadStream) {
  const rows = database.select({id: assets.id, userId: assets.userId, contentType: assets.contentType, size: assets.size, sha: assets.swipeSha256, visual: assets.swipeVisualHash})
    .from(assets).innerJoin(bookmarkAssets, eq(bookmarkAssets.assetId, assets.id))
    .innerJoin(bookmarks, eq(bookmarks.id, bookmarkAssets.id))
    .where(and(gt(assets.id, cursor), or(isNull(assets.swipeSha256), isNull(assets.swipeVisualHash)),
      eq(assets.assetType, AssetTypes.BOOKMARK_ASSET), eq(assets.userId, bookmarks.userId)))
    .orderBy(asc(assets.id)).limit(8).all();
  for (const row of rows) {
    signal.throwIfAborted();
    try {
      const stream = await open({userId: row.userId, assetId: row.id});
      const chunks: Buffer[] = [];
      let total = 0;
      const collect = row.visual === null && row.contentType?.startsWith("image/") && (row.size ?? Infinity) <= 20 * 1024 * 1024;
      async function* bytes() {
        for await (const chunk of stream as AsyncIterable<Buffer>) {
          const b = Buffer.from(chunk);
          total += b.length;
          if (collect && total <= 20 * 1024 * 1024) chunks.push(b);
          yield b;
        }
      }
      const hash = await fingerprintStream(bytes(), signal);
      const visual = collect && total <= 20 * 1024 * 1024
        ? await swipeImageFingerprint(Buffer.concat(chunks)) : null;
      signal.throwIfAborted();
      database.update(assets).set({swipeSha256: hash, swipeVisualHash: row.visual ?? visual ?? ""}).where(and(
        eq(assets.id, row.id), eq(assets.userId, row.userId), or(isNull(assets.swipeSha256), isNull(assets.swipeVisualHash)),
        eq(assets.assetType, AssetTypes.BOOKMARK_ASSET),
      )).run();
    } catch {
      if (signal.aborted) return cursor;
      logger.warn("Swipe historical asset fingerprint deferred");
    }
  }
  return rows.at(-1)?.id ?? "";
}

export async function runAssetFingerprints(signal: AbortSignal) {
  let cursor = "";
  while (!signal.aborted) {
    try {
      await delay(cursor ? 5_000 : 60_000, undefined, {signal});
      cursor = await fingerprintBatch(db, cursor, signal);
    } catch {
      if (signal.aborted) return;
      logger.warn("Swipe fingerprint worker will retry");
    }
  }
}
