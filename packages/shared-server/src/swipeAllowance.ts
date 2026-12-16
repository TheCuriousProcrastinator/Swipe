import { and, eq } from "drizzle-orm";
import type { DB } from "@karakeep/db";
import { bookmarkAssets, bookmarks, swipeAiAllowance } from "@karakeep/db/schema";
import { z } from "zod";

export const allowanceLimitsSchema = z.object({
  weeklyReserve: z.number().int().min(0).max(50),
  sessionReserve: z.number().int().min(0).max(50),
});
export const DEFAULT_ALLOWANCE_LIMITS = { weeklyReserve: 5, sessionReserve: 10 };
export const allowanceObservationSchema = z.object({
  weeklyRemaining: z.number().min(0).max(100),
  sessionRemaining: z.number().min(0).max(100),
}).nullable();
export function readAllowance(database: Pick<DB, "select">, userId: string) {
  const row = database.select().from(swipeAiAllowance).where(eq(swipeAiAllowance.userId, userId)).get();
  return row ? { ...allowanceLimitsSchema.parse(row), weeklyRemaining: row.weeklyRemaining,
    sessionRemaining: row.sessionRemaining, checkedAt: row.checkedAt } : {
    ...DEFAULT_ALLOWANCE_LIMITS, weeklyRemaining: null, sessionRemaining: null, checkedAt: null,
  };
}
export function saveAllowance(database: DB, userId: string, limits: z.infer<typeof allowanceLimitsSchema>) {
  const value = allowanceLimitsSchema.parse(limits);
  database.insert(swipeAiAllowance).values({ userId, ...value }).onConflictDoUpdate({
    target: swipeAiAllowance.userId, set: value,
  }).run();
  return readAllowance(database, userId);
}
// The shared subscription can dispatch only for one active image owner.
// Never infer a user's identity from the request text or accept a caller-supplied ID.
export function observeAllowance(database: DB, observation: unknown, now = Date.now()) {
  const value = allowanceObservationSchema.parse(observation);
  return database.transaction(tx => {
    const owners = tx.selectDistinct({ id: bookmarks.userId }).from(bookmarks)
      .innerJoin(bookmarkAssets, eq(bookmarkAssets.id, bookmarks.id))
      .where(and(eq(bookmarks.archived, false), eq(bookmarkAssets.assetType, "image"))).limit(2).all();
    if (owners.length !== 1) return null;
    const userId = owners[0].id;
    const update = { weeklyRemaining: value?.weeklyRemaining ?? null,
      sessionRemaining: value?.sessionRemaining ?? null, checkedAt: now };
    tx.insert(swipeAiAllowance).values({ userId, ...update }).onConflictDoUpdate({
      target: swipeAiAllowance.userId, set: update,
    }).run();
    return allowanceLimitsSchema.parse(readAllowance(tx, userId));
  }, { behavior: "immediate" });
}
