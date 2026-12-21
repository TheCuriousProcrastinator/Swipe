/** Only canonical, ordinary Instagram post URLs. Never forward tracking parameters. */
export function instagramPostUrl(input: string): string | null {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com", "instagr.am", "www.instagr.am"].includes(url.hostname) || url.username || url.password || url.port) return null;
    const match = /^\/(?:[A-Za-z0-9_.]{1,30}\/)?(p|reels?|tv)\/([A-Za-z0-9_-]{5,100})\/?$/.exec(url.pathname);
    return match ? `https://www.instagram.com/${match[1] === "reels" ? "reel" : match[1]}/${match[2]}/` : null;
  } catch { return null; }
}
export function instagramCode(input: string): string | null {
  return instagramPostUrl(input)?.split("/").at(-2) ?? null;
}
export const SOCIAL_JOB_CAP_MICROS = 100_000;
export const SOCIAL_MONTH_CAP_MICROS = 4_000_000;
export const SOCIAL_FILE_LIMIT = 100 * 1024 * 1024;
export const SOCIAL_POST_LIMIT = 256 * 1024 * 1024;
export const SOCIAL_MAX_SLIDES = 20;
export function utcMonth(now = new Date()) { return now.toISOString().slice(0, 7); }
// No new work from 23:31 through 04:00 Eastern, allowing the 20-minute job
// deadline to expire before the Ninja backup window starts at 00:01.
export function socialBackupWindow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const hour = Number(parts.find(p=>p.type==="hour")?.value);
  const minute = Number(parts.find(p=>p.type==="minute")?.value);
  return hour*60+minute >= 23*60+31 || hour*60+minute < 4*60;
}
export function canReserveSocial(spent: number) {
  return Number.isSafeInteger(spent) && spent >= 0 && spent + SOCIAL_JOB_CAP_MICROS <= SOCIAL_MONTH_CAP_MICROS;
}
export type SocialMedia = { assetId: string; mime: "image/jpeg" | "image/png" | "image/webp" | "video/mp4"; width: number; height: number; audio: boolean; bytes: number };
export type SocialArchiveStatus = "pending" | "running" | "archived" | "partial" | "unavailable" | "uncertain";
export type SocialArchiveView = {
  status: SocialArchiveStatus | "pending" | "disabled" | "not-queued" | "not-web-capture" | "budget-limit";
  creator?: string | null; caption?: string | null; publishedAt?: string | null;
  media: SocialMedia[]; usedMicros?: number; actualMicros?: number; heldMicros?: number; capMicros?: number; canQueue?: boolean;
};
