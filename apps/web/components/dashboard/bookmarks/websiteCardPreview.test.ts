import { describe, expect, it } from "vitest";

import {
  getWebsiteCardPreviews,
  getWebsiteCardTitle,
  getWebsiteCardVisual,
  getWebsiteFallbackDescription,
  getWebsiteFallbackName,
  isWebsiteHomepage,
} from "./websiteCardPreview";

const link = {
  url: "https://example.com/",
  imageAssetId: "banner",
  screenshotAssetId: "screen",
  imageUrl: "https://example.com/cover.jpg",
};
const screen = { url: "/api/assets/screen", isScreenshot: true };
const banner = { url: "/api/assets/banner", isScreenshot: false };
const remote = { url: link.imageUrl, isScreenshot: false };

describe("website card previews", () => {
  it("prefers the actual page for normal homepages", () => {
    expect(getWebsiteCardPreviews(link)).toEqual([screen, banner, remote]);
  });
  it("retains content thumbnails for articles and social/video posts", () => {
    for (const url of ["https://example.com/article", "https://www.instagram.com/p/a/", "https://youtu.be/a", "https://www.youtube.com/", "https://www.tiktok.com/"]) {
      expect(getWebsiteCardPreviews({ ...link, url })).toEqual([banner, screen, remote]);
    }
  });
  it("falls back through available images without inventing an image", () => {
    expect(getWebsiteCardPreviews({ ...link, screenshotAssetId: null })).toEqual([banner, remote]);
    expect(getWebsiteCardPreviews({ ...link, screenshotAssetId: null, imageAssetId: null, imageUrl: null })).toEqual([]);
  });
  it("deduplicates identical sources", () => {
    expect(getWebsiteCardPreviews({ ...link, imageUrl: screen.url })).toEqual([screen, banner]);
  });
  it("does not confuse lookalike host names with media hosts", () => {
    expect(isWebsiteHomepage("https://notyoutube.com/")).toBe(true);
    expect(isWebsiteHomepage("https://www.youtube.com/")).toBe(false);
    expect(isWebsiteHomepage("invalid")).toBe(false);
  });
  it("shortens only ordinary homepage metadata titles", () => {
    expect(getWebsiteCardTitle(link.url, "Hers | Women's Healthcare | Hers", false)).toBe("Hers");
    expect(getWebsiteCardTitle(link.url, "My title | My notes", true)).toBe("My title | My notes");
    expect(getWebsiteCardTitle(link.url, "Example | Notes", true)).toBe("Example | Notes");
    expect(getWebsiteCardTitle("https://www.hims.com/", "Hims | Men’s Telehealth for Hair, ED, Weight Loss & Mental Health", true)).toBe("Hims");
    expect(getWebsiteCardTitle("https://www.forhers.com/", "Hers | Women’s Healthcare | Hers", true)).toBe("Hers");
    expect(getWebsiteFallbackName("https://www.forhers.com/", "Hers | Women’s Healthcare | Hers")).toBe("Hers");
    expect(getWebsiteFallbackName("https://example.com/", "A custom title")).toBe("example.com");
    expect(getWebsiteCardTitle("https://example.com/article", "Article | Site", false)).toBe("Article | Site");
    expect(getWebsiteCardTitle(link.url, "CRED. not everyone gets it.", false)).toBe("CRED. not everyone gets it.");
  });

  it("renders a real preview first and falls through failed candidates in order", () => {
    const custom = { url: "/api/assets/custom", isScreenshot: true };
    const previews = [custom, screen, banner, remote];
    expect(getWebsiteCardVisual(previews, [], false)).toEqual({ kind: "image", preview: custom });
    expect(getWebsiteCardVisual(previews, [custom.url], false)).toEqual({ kind: "image", preview: screen });
    expect(getWebsiteCardVisual(previews, [custom.url, screen.url], false)).toEqual({ kind: "image", preview: banner });
    expect(getWebsiteCardVisual(previews, previews.map((p) => p.url), false)).toEqual({ kind: "none" });
  });
  it("uses a loading state only during an active crawl, not an empty cover", () => {
    expect(getWebsiteCardVisual([], [], false)).toEqual({ kind: "none" });
    expect(getWebsiteCardVisual([], [], true)).toEqual({ kind: "loading" });
    expect(getWebsiteCardVisual([screen], [screen.url], true)).toEqual({ kind: "loading" });
    expect(getWebsiteCardVisual([screen], [], true)).toEqual({ kind: "image", preview: screen });
  });
  it("uses only existing, nonredundant descriptions for a metadata-only card", () => {
    expect(getWebsiteFallbackDescription(" Hims ", "hims")).toBeUndefined();
    expect(getWebsiteFallbackDescription("  ", "Hims")).toBeUndefined();
    expect(getWebsiteFallbackDescription(null, "Hims")).toBeUndefined();
    expect(getWebsiteFallbackDescription(" Men's   healthcare ", "Hims")).toBe("Men's healthcare");
  });
});
