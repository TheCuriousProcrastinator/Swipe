import type { ZAssetType } from "../types/bookmarks";

// Reserved attachment filenames distinguish a deliberate cover from normal
// uploads. The crawler only replaces its own screenshot/banner asset types.
export const WEBSITE_COVER_PREFIX = "swipe-website-cover-v1";
const coverNames = new Set(["jpg", "png", "webp"].map((ext) => `${WEBSITE_COVER_PREFIX}.${ext}`));

export function getWebsiteCover<T extends { id: string; assetType: ZAssetType; fileName?: string | null }>(assets: readonly T[]): T | undefined {
  return assets.filter((asset) => asset.assetType === "userUploaded" && coverNames.has(asset.fileName ?? ""))
    .sort((a,b) => a.id.localeCompare(b.id))[0];
}

const mediaHosts = [
  "youtube.com", "youtu.be", "instagram.com", "facebook.com", "fb.watch",
  "tiktok.com", "pinterest.com", "pin.it", "x.com", "twitter.com",
  "vimeo.com", "reddit.com", "linkedin.com", "threads.net", "threads.com",
];

export function isCaptureHomepage(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash &&
      !mediaHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}

export function sameCaptureUrl(a: string, b: string): boolean {
  try { return new URL(a).href === new URL(b).href; } catch { return false; }
}

export function websiteCoverFileName(type: string): string | undefined {
  const ext = type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : type === "image/webp" ? "webp" : undefined;
  return ext ? `${WEBSITE_COVER_PREFIX}.${ext}` : undefined;
}
