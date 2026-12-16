/** Last observed shared allowance is not a live provider status. */
export function allowanceWaitReason(value: {
  weeklyReserve: number; sessionReserve: number; weeklyRemaining: number | null;
  sessionRemaining: number | null; checkedAt: number | null;
} | undefined, now = Date.now()): string | null {
  if (!value || value.checkedAt === null || now - value.checkedAt > 16 * 60_000 || value.checkedAt > now) return null;
  if (value.weeklyRemaining === null || value.sessionRemaining === null) return "Last allowance check unavailable; processing waits for a valid check.";
  if (value.weeklyRemaining <= value.weeklyReserve || value.sessionRemaining <= value.sessionReserve) {
    return "Last allowance check was at or below your reserve. Waiting for sufficient allowance.";
  }
  return null;
}
