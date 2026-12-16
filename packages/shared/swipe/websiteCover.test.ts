import { describe, expect, it } from "vitest";
import { getWebsiteCover, isCaptureHomepage, sameCaptureUrl, websiteCoverFileName } from "./websiteCover";

describe("website covers", () => {
  it("keeps custom covers independent of crawler images", () => {
    const cover = { id: "custom", assetType: "userUploaded" as const, fileName: "swipe-website-cover-v1.jpg" };
    expect(getWebsiteCover([
      { id: "banner", assetType: "bannerImage", fileName: cover.fileName },
      { id: "ordinary", assetType: "userUploaded", fileName: "photo.jpg" },
      cover,
    ])).toEqual(cover);
    expect(getWebsiteCover([{ ...cover, assetType: "screenshot" }])).toBeUndefined();
  });
  it("only recognizes actual homepage capture targets", () => {
    expect(isCaptureHomepage("https://www.hims.com/")).toBe(true);
    for (const url of ["https://example.com/private", "https://example.com/?token=a", "https://user:pass@example.com/", "https://example.com/#account", "https://www.youtube.com/", "https://instagram.com/", "file:///", "bad"]) {
      expect(isCaptureHomepage(url)).toBe(false);
    }
    expect(sameCaptureUrl("https://example.com", "https://example.com/")).toBe(true);
    expect(sameCaptureUrl("https://example.com/", "https://example.com/other")).toBe(false);
  });
  it("allows raster cover formats only", () => {
    expect(websiteCoverFileName("image/jpeg")).toBe("swipe-website-cover-v1.jpg");
    expect(websiteCoverFileName("image/png")).toBe("swipe-website-cover-v1.png");
    expect(websiteCoverFileName("image/svg+xml")).toBeUndefined();
    expect(websiteCoverFileName("text/html")).toBeUndefined();
  });
});
