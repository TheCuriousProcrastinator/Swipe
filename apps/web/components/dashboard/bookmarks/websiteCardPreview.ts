import type { ZBookmarkedLink } from "@karakeep/shared/types/bookmarks";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";

type PreviewLink = Pick<
  ZBookmarkedLink,
  "url" | "imageAssetId" | "screenshotAssetId" | "imageUrl"
>;
export type WebsitePreview = { url: string; isScreenshot: boolean };

// Social/video content uses its own thumbnail, not a generic page screenshot.
const mediaHosts = [
  "youtube.com", "youtu.be", "instagram.com", "facebook.com", "fb.watch",
  "tiktok.com", "pinterest.com", "pin.it", "x.com", "twitter.com",
  "vimeo.com", "reddit.com", "linkedin.com", "threads.net", "threads.com",
];

export function isWebsiteHomepage(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.pathname === "/" &&
      !mediaHosts.some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
}

export function getWebsiteCardPreviews(link: PreviewLink): WebsitePreview[] {
  const screenshot = link.screenshotAssetId
    ? { url: getAssetUrl(link.screenshotAssetId), isScreenshot: true }
    : null;
  const banner = link.imageAssetId
    ? { url: getAssetUrl(link.imageAssetId), isScreenshot: false }
    : null;
  const remote = link.imageUrl
    ? { url: link.imageUrl, isScreenshot: false }
    : null;
  const candidates = isWebsiteHomepage(link.url)
    ? [screenshot, banner, remote]
    : [banner, screenshot, remote];
  const seen = new Set<string>();
  return candidates.filter((item): item is WebsitePreview => {
    if (!item || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

// Display-only. Do not alter user-entered titles or stored/searchable metadata.
export function getWebsiteCardTitle(
  url: string,
  title: string,
  hasCustomTitle: boolean,
): string {
  if (!isWebsiteHomepage(url)) return title;
  if (hasCustomTitle) return (title.length >= 45 || title.split("|").length > 2) ? matchingBrand(url, title) ?? title : title;
  const parts = title.split("|");
  const first = parts[0]?.trim();
  return parts.length > 1 && first && first.length <= 45 ? first : title;
}

// Display-only: a recognizable brand-first SEO title can be shortened even
// when the extension originally populated the bookmark title. Stored titles
// and genuinely custom titles remain untouched.
function matchingBrand(rawUrl: string, title: string): string | null {
  try {
    const label = new URL(rawUrl).hostname.replace(/^www\./, "").split(".")[0];
    const first = title.split("|")[0]?.trim();
    const normalized = first?.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!title.includes("|") || !first || !normalized || normalized.length < 3 || first.length > 30) return null;
    return label === normalized || label === `for${normalized}` ? first : null;
  } catch { return null; }
}

export function getWebsiteFallbackName(url: string, title: string): string {
  return matchingBrand(url, title) ?? (() => {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return title; }
  })();
}

// A failed image is not a visual asset. Keep the loading state only while the
// crawler is actually pending; once all candidates fail, render metadata only.
export function getWebsiteCardVisual(
  previews: WebsitePreview[],
  failed: readonly string[],
  crawling: boolean,
): { kind: "image"; preview: WebsitePreview } | { kind: "loading" } | { kind: "none" } {
  const preview = previews.find((item) => !failed.includes(item.url));
  if (preview) return { kind: "image", preview };
  return crawling ? { kind: "loading" } : { kind: "none" };
}

export function getWebsiteFallbackDescription(
  description: string | null | undefined,
  title: string,
): string | undefined {
  const text = description?.replace(/\s+/g, " ").trim();
  if (!text || text.toLowerCase() === title.replace(/\s+/g, " ").trim().toLowerCase()) return undefined;
  return text;
}
