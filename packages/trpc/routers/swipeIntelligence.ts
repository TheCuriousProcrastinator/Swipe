import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { triggerSearchReindex } from "@karakeep/shared-server";
import logger from "@karakeep/shared/logger";
import { z } from "zod";
import { bookmarkAssets, bookmarks, swipeImageIntelligence, swipeImagePalettes } from "@karakeep/db/schema";
import { parseIntelligence } from "@karakeep/shared/swipe/intelligence";
import { PALETTE_VERSION } from "@karakeep/shared/swipe/palette";
import { router, sessionProcedure } from "../index";
import type { AuthedContext } from "../index";

const inputSchema = z.object({ bookmarkId: z.string().min(1), assetId: z.string().min(1) });
const paletteSchema = z.array(z.object({ hex: z.string().regex(/^#[0-9a-fA-F]{6}$/), proportion: z.number().min(0).max(1) })).max(5);
function verifyImage(ctx: AuthedContext, input: z.infer<typeof inputSchema>) {
  const image = ctx.db.select({ id: bookmarks.id }).from(bookmarks)
    .innerJoin(bookmarkAssets, eq(bookmarkAssets.id, bookmarks.id))
    .where(and(eq(bookmarks.userId, ctx.user.id), eq(bookmarks.id, input.bookmarkId),
      eq(bookmarkAssets.assetId, input.assetId), eq(bookmarkAssets.assetType, "image"))).get();
  if (!image) throw new TRPCError({ code: "NOT_FOUND", message: "Image not found" });
}
export const swipeIntelligenceRouter = router({
  get: sessionProcedure.input(inputSchema).query(({ ctx, input }) => {
    verifyImage(ctx, input);
    const ai = ctx.db.select().from(swipeImageIntelligence).where(and(
      eq(swipeImageIntelligence.bookmarkId, input.bookmarkId), eq(swipeImageIntelligence.assetId, input.assetId))).get();
    const palette = ctx.db.select().from(swipeImagePalettes).where(and(
      eq(swipeImagePalettes.bookmarkId, input.bookmarkId), eq(swipeImagePalettes.assetId, input.assetId),
      eq(swipeImagePalettes.algorithmVersion, PALETTE_VERSION))).get();
    const parsed = palette ? paletteSchema.safeParse(palette.colors) : null;
    return { palette: parsed?.success ? parsed.data : null,
      analysis: ai ? { status: ai.status, model: ai.model, updatedAt: ai.updatedAt,
        result: ai.status === "success" && ai.result ? parseIntelligence(ai.result) : null } : null };
  }),
  updateKeywords: sessionProcedure.input(inputSchema.extend({
    updatedAt: z.date(), keywords: z.array(z.string().trim().min(1).max(100)).max(15),
  })).mutation(async ({ ctx, input }) => {
    verifyImage(ctx, input);
    const saved = ctx.db.transaction(tx => {
      const row = tx.select().from(swipeImageIntelligence).where(and(
        eq(swipeImageIntelligence.bookmarkId, input.bookmarkId), eq(swipeImageIntelligence.assetId, input.assetId),
        eq(swipeImageIntelligence.status, "success"))).get();
      if (!row?.result || row.updatedAt.getTime() !== input.updatedAt.getTime())
        throw new TRPCError({ code: "CONFLICT", message: "Analysis changed. Refresh and try again." });
      const result = parseIntelligence({ ...row.result, keywords: input.keywords });
      const updatedAt = new Date(Math.max(Date.now(), row.updatedAt.getTime()+1));
      const changes = tx.update(swipeImageIntelligence).set({ result, updatedAt }).where(and(
        eq(swipeImageIntelligence.bookmarkId, input.bookmarkId), eq(swipeImageIntelligence.assetId, input.assetId),
        eq(swipeImageIntelligence.status, "success"), eq(swipeImageIntelligence.updatedAt, input.updatedAt))).run().changes;
      if (changes !== 1) throw new TRPCError({ code: "CONFLICT", message: "Analysis changed. Refresh and try again." });
      return { result, updatedAt };
    });
    try { await triggerSearchReindex(input.bookmarkId); }
    catch { logger.warn("Swipe keyword edit saved; search reindex requires retry"); }
    return saved;
  }),
});
