import { experimental_trpcMiddleware } from "@trpc/server";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { bookmarks } from "@karakeep/db/schema";
import { getBookmarksConditionFromMatcher } from "../lib/search";

import {
  zCreateTagRequestSchema,
  zGetTagResponseSchema,
  zTagBasicSchema,
  zTagListResponseSchema,
  zTagListValidatedRequestSchema,
  zUpdateTagRequestSchema,
} from "@karakeep/shared/types/tags";

import { addLogFields } from "@karakeep/shared-server";

import type { AuthedContext } from "../index";
import {
  createEventLogMiddleware,
  createScopedAuthedProcedure,
  router,
} from "../index";
import { Tag } from "../models/tags";

const tagsProcedure = createScopedAuthedProcedure("tags");

export const ensureTagOwnership = experimental_trpcMiddleware<{
  ctx: AuthedContext;
  input: { tagId: string };
}>().create(async (opts) => {
  const tag = await Tag.fromId(opts.ctx, opts.input.tagId);
  return opts.next({
    ctx: {
      ...opts.ctx,
      tag,
    },
  });
});

export const tagsAppRouter = router({
  untaggedCount: tagsProcedure
    .output(z.number().int().nonnegative())
    .query(async ({ ctx }) => {
      const condition = await getBookmarksConditionFromMatcher(ctx, { type: "tagged", tagged: false });
      const [row] = await ctx.db.select({ total: count() }).from(bookmarks)
        .where(and(eq(bookmarks.userId, ctx.user.id), eq(bookmarks.archived, false), condition));
      return row.total;
    }),
  create: tagsProcedure
    .use(createEventLogMiddleware("tag.create"))
    .input(zCreateTagRequestSchema)
    .output(zTagBasicSchema)
    .mutation(async ({ input, ctx }) => {
      const tag = await Tag.create(ctx, input);
      addLogFields<"tag.create">({ "tag.id": tag.tag.id });
      return tag.asBasicTag();
    }),

  get: tagsProcedure
    .input(
      z.object({
        tagId: z.string(),
      }),
    )
    .output(zGetTagResponseSchema)
    .use(ensureTagOwnership)
    .query(async ({ ctx }) => {
      return await ctx.tag.getStats();
    }),
  delete: tagsProcedure
    .input(
      z.object({
        tagId: z.string(),
      }),
    )
    .use(ensureTagOwnership)
    .mutation(async ({ ctx }) => {
      await ctx.tag.delete();
    }),
  deleteUnused: tagsProcedure
    .output(
      z.object({
        deletedTags: z.number(),
      }),
    )
    .mutation(async ({ ctx }) => {
      const deletedCount = await Tag.deleteUnused(ctx);
      return { deletedTags: deletedCount };
    }),
  update: tagsProcedure
    .input(zUpdateTagRequestSchema)
    .output(zTagBasicSchema)
    .use(ensureTagOwnership)
    .mutation(async ({ input, ctx }) => {
      await ctx.tag.update(input);
      return ctx.tag.asBasicTag();
    }),
  merge: tagsProcedure
    .input(
      z.object({
        intoTagId: z.string(),
        fromTagIds: z.array(z.string()),
      }),
    )
    .output(
      z.object({
        mergedIntoTagId: z.string(),
        deletedTags: z.array(z.string()),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      return await Tag.merge(ctx, input);
    }),
  list: tagsProcedure
    .input(
      // TODO: Remove the optional and default once the next release is out.
      zTagListValidatedRequestSchema
        .optional()
        .default(zTagListValidatedRequestSchema.parse({})),
    )
    .output(zTagListResponseSchema)
    .query(async ({ ctx, input }) => {
      return await Tag.getAll(ctx, {
        nameContains: input.nameContains,
        ids: input.ids,
        attachedBy: input.attachedBy,
        sortBy: input.sortBy,
        pagination: input.limit
          ? {
              page: input.cursor?.page ?? 0,
              limit: input.limit,
            }
          : undefined,
      });
    }),
});
