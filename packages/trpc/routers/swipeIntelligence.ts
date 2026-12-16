import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { triggerSearchReindex, allowanceLimitsSchema, readAllowance, saveAllowance } from "@karakeep/shared-server";
import logger from "@karakeep/shared/logger";
import { z } from "zod";
import { bookmarkAssets, bookmarks, swipeImageIntelligence, swipeImagePalettes, users } from "@karakeep/db/schema";
import { parseIntelligence, INTELLIGENCE_MODEL, INTELLIGENCE_PROMPT_VERSION } from "@karakeep/shared/swipe/intelligence";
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
  allowanceSettings: sessionProcedure.query(({ ctx }) => {
    const owner = ctx.db.select({ enabled: users.swipeAutoImageAnalysis }).from(users).where(eq(users.id, ctx.user.id)).get();
    if (!owner) throw new TRPCError({ code: "NOT_FOUND" });
    return { ...readAllowance(ctx.db, ctx.user.id), automaticEnabled: owner.enabled };
  }),
  setAllowanceLimits: sessionProcedure.input(allowanceLimitsSchema).mutation(({ ctx, input }) => {
    return saveAllowance(ctx.db, ctx.user.id, input);
  }),
  queueSettings: sessionProcedure.query(({ ctx }) => {
    const owner = ctx.db.select({ enabled: users.swipeAutoImageAnalysis }).from(users)
      .where(eq(users.id, ctx.user.id)).get();
    if (!owner) throw new TRPCError({ code: "NOT_FOUND" });
    const images = ctx.db.select({ status: swipeImageIntelligence.status }).from(bookmarks)
      .innerJoin(bookmarkAssets, eq(bookmarkAssets.id, bookmarks.id))
      .leftJoin(swipeImageIntelligence, and(eq(swipeImageIntelligence.bookmarkId, bookmarks.id),
        eq(swipeImageIntelligence.assetId, bookmarkAssets.assetId)))
      .where(and(eq(bookmarks.userId, ctx.user.id), eq(bookmarks.archived, false), eq(bookmarkAssets.assetType, "image"))).all();
    return { enabled: owner.enabled, total: images.length,
      waiting: images.filter(r => r.status === null || r.status === "pending").length,
      running: images.filter(r => r.status === "running").length,
      analyzed: images.filter(r => r.status === "success").length,
      needsAttention: images.filter(r => r.status === "failure" || r.status === "uncertain").length };
  }),
  setAutomatic: sessionProcedure.input(z.object({ enabled: z.boolean() })).mutation(({ ctx, input }) => {
    const changes = ctx.db.update(users).set({ swipeAutoImageAnalysis: input.enabled })
      .where(eq(users.id, ctx.user.id)).run().changes;
    if (changes !== 1) throw new TRPCError({ code: "NOT_FOUND" });
    return { enabled: input.enabled };
  }),
  requestAnalysis: sessionProcedure.input(inputSchema.extend({ retryUncertain: z.boolean().default(false) })).mutation(({ ctx, input }) => {
    return ctx.db.transaction(tx => {
      const image = tx.select({ id: bookmarks.id }).from(bookmarks)
        .innerJoin(bookmarkAssets, eq(bookmarkAssets.id, bookmarks.id))
        .where(and(eq(bookmarks.userId, ctx.user.id), eq(bookmarks.id, input.bookmarkId), eq(bookmarks.archived, false), eq(bookmarkAssets.assetId, input.assetId), eq(bookmarkAssets.assetType, "image"))).get();
      if (!image) throw new TRPCError({ code: "NOT_FOUND" });
      const row = tx.select().from(swipeImageIntelligence).where(eq(swipeImageIntelligence.bookmarkId, input.bookmarkId)).get();
      if (row?.assetId === input.assetId) {
        if (row.status === "running" || row.status === "success") throw new TRPCError({ code: "CONFLICT", message: "This image is already analyzed or processing." });
        if (row.status === "uncertain" && !input.retryUncertain) throw new TRPCError({ code: "BAD_REQUEST", message: "Confirm retry of an uncertain request." });
        if (row.status === "pending" && row.manualRequested) return { queued: true };
      }
      const value = { bookmarkId: input.bookmarkId, assetId: input.assetId, model: INTELLIGENCE_MODEL, promptVersion: INTELLIGENCE_PROMPT_VERSION, status: "pending" as const, requestId: null, result: null, error: null, manualRequested: true, updatedAt: new Date() };
      tx.insert(swipeImageIntelligence).values(value).onConflictDoUpdate({ target: swipeImageIntelligence.bookmarkId, set: value }).run();
      return { queued: true };
    });
  }),
  get: sessionProcedure.input(inputSchema).query(({ ctx, input }) => {
    verifyImage(ctx, input);
    const ai = ctx.db.select().from(swipeImageIntelligence).where(and(
      eq(swipeImageIntelligence.bookmarkId, input.bookmarkId), eq(swipeImageIntelligence.assetId, input.assetId))).get();
    const palette = ctx.db.select().from(swipeImagePalettes).where(and(
      eq(swipeImagePalettes.bookmarkId, input.bookmarkId), eq(swipeImagePalettes.assetId, input.assetId),
      eq(swipeImagePalettes.algorithmVersion, PALETTE_VERSION))).get();
    const parsed = palette ? paletteSchema.safeParse(palette.colors) : null;
    return { palette: parsed?.success ? parsed.data : null,
      analysis: ai ? { status: ai.status, model: ai.model, updatedAt: ai.updatedAt, manualRequested: ai.manualRequested,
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
