import { findSwipeVisualDuplicates } from "../lib/swipeVisualDuplicates";
import { and, eq, isNull, notExists } from "drizzle-orm";
import { deleteAsset } from "@karakeep/shared-server";
import { assets, bookmarkAssets, AssetTypes } from "@karakeep/db/schema";
import { replaceVideoCover, videoCoverInput } from "../lib/videoCover";
import { z } from "zod";

import {
  zAssetSchema,
  zAssetTypesSchema,
} from "@karakeep/shared/types/bookmarks";

import { createScopedAuthedProcedure, router } from "../index";
import { Asset } from "../models/assets";
import { ensureBookmarkOwnership } from "./bookmarks";

const assetsProcedure = createScopedAuthedProcedure("assets");

export const assetsAppRouter = router({
  discardDuplicateUpload: assetsProcedure.input(z.object({ assetId: z.string() })).mutation(async ({ctx,input}) => {
    const removed = ctx.db.delete(assets).where(and(eq(assets.id,input.assetId), eq(assets.userId,ctx.user.id), eq(assets.assetType,AssetTypes.UNKNOWN), isNull(assets.bookmarkId), notExists(ctx.db.select({id:bookmarkAssets.id}).from(bookmarkAssets).where(eq(bookmarkAssets.assetId,input.assetId))))).returning({id:assets.id}).get();
    if (removed) await deleteAsset({userId:ctx.user.id,assetId:removed.id}).catch(() => undefined);
  }),
  visualDuplicateCandidates: assetsProcedure
    .input(z.object({ assetId: z.string() }))
    .output(z.array(z.object({ bookmarkId: z.string(), distance: z.number(), assetId: z.string() })))
    .query(async ({ ctx, input }) => {
      const source = await Asset.fromId(ctx, input.assetId);
      source.ensureOwnership();
      if (source.asset.assetType !== AssetTypes.UNKNOWN || source.asset.bookmarkId !== null || !source.asset.contentType?.startsWith("image/")) return [];
      return findSwipeVisualDuplicates(ctx.db, ctx.user.id, input.assetId).flatMap(candidate => {
        const row = ctx.db.select({assetId:bookmarkAssets.assetId}).from(bookmarkAssets).where(eq(bookmarkAssets.id,candidate.bookmarkId)).get();
        return row?.assetId ? [{...candidate,assetId:row.assetId}] : [];
      });
    }),
  setVideoCover: assetsProcedure.input(videoCoverInput).use(ensureBookmarkOwnership).mutation(async ({ctx,input}) => replaceVideoCover(ctx,input)),
  list: assetsProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
        cursor: z.number().nullish(),
        sortBy: z.enum(["size", "newest"]).default("size"),
      }),
    )
    .output(
      z.object({
        assets: z.array(
          z.object({
            id: z.string(),
            assetType: zAssetTypesSchema,
            size: z.number(),
            contentType: z.string().nullable(),
            fileName: z.string().nullable(),
            bookmarkId: z.string().nullable(),
            bookmarkTitle: z.string().nullable(),
            bookmarkUrl: z.string().nullable(),
          }),
        ),
        nextCursor: z.number().nullish(),
        totalCount: z.number(),
        totalSize: z.number(),
      }),
    )
    .query(async ({ input, ctx }) => {
      return await Asset.list(ctx, {
        limit: input.limit,
        cursor: input.cursor ?? null,
        sortBy: input.sortBy,
      });
    }),
  attachAsset: assetsProcedure
    .input(
      z.object({
        bookmarkId: z.string(),
        asset: z.object({
          id: z.string(),
          assetType: zAssetTypesSchema,
        }),
      }),
    )
    .output(zAssetSchema)
    .use(ensureBookmarkOwnership)
    .mutation(async ({ input, ctx }) => {
      return await Asset.attachAsset(ctx, input);
    }),
  replaceAsset: assetsProcedure
    .input(
      z.object({
        bookmarkId: z.string(),
        oldAssetId: z.string(),
        newAssetId: z.string(),
      }),
    )
    .output(z.void())
    .use(ensureBookmarkOwnership)
    .mutation(async ({ input, ctx }) => {
      await Asset.replaceAsset(ctx, input);
    }),
  detachAsset: assetsProcedure
    .input(
      z.object({
        bookmarkId: z.string(),
        assetId: z.string(),
      }),
    )
    .output(z.void())
    .use(ensureBookmarkOwnership)
    .mutation(async ({ input, ctx }) => {
      await Asset.detachAsset(ctx, input);
    }),
});
