import { describe, expect, it } from "vitest";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { webLinkCapture } from "./webLinkCapture";

describe("web link capture provenance", () => {
  it("sets web provenance for a single URL without changing the URL", () => {
    const url = "https://www.instagram.com/reel/abc123/?igsh=example";
    expect(webLinkCapture(url)).toEqual({ type: BookmarkTypes.LINK, url, source: "web" });
  });
  it("sets web provenance for every URL in a multi-link capture", () => {
    const urls = ["https://example.com/", "https://www.instagram.com/p/abc123/"];
    expect(urls.map(webLinkCapture)).toEqual(urls.map(url => ({ type: BookmarkTypes.LINK, url, source: "web" })));
  });
});
