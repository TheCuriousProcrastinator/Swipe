import { describe, expect, it } from "vitest";
import { socialCapturePlatform, instagramCaptureTitle, isSocialPageAsset, socialIdentity, youtubeVideoId } from "./socialCapture";
describe("social capture policy", () => {
  it("matches posts and videos, not profiles or unrelated sites", () => {
    for (const url of ["https://www.youtube.com/watch?x=1&v=abcdefghijk", "https://youtu.be/abcdefghijk", "https://www.youtube.com/shorts/abcdefghijk"]) expect(socialCapturePlatform(url)).toBe("youtube");
    expect(socialCapturePlatform("https://www.instagram.com/reel/abcdef/")).toBe("instagram");
    for (const url of ["https://youtube.com/@channel", "https://instagram.com/user/", "https://youtube.com.evil.test/watch?v=abcdefghijk", "https://example.com/article"]) expect(socialCapturePlatform(url)).toBeNull();
  });
  it("formats titles without captions or platform prefix", () => {
    expect(instagramCaptureTitle("https://instagram.com/reel/abcdef/", "@alex")).toBe("Reel by @alex");
    expect(instagramCaptureTitle("https://instagram.com/p/abcdef/", "alex", "carousel")).toBe("Carousel by @alex");
    expect(instagramCaptureTitle("https://instagram.com/reel/abcdef/", null)).toBe("Reel");
  });
  it("preserves actual media and manual attachments", () => {
    for (const type of ["linkScreenshot", "linkPdf", "linkHtmlContent", "linkFullPageArchive", "linkPrecrawledArchive"]) expect(isSocialPageAsset(type)).toBe(true);
    for (const type of ["userUploaded", "linkBannerImage", "linkVideo", "bookmarkAsset"]) expect(isSocialPageAsset(type)).toBe(false);
  });
});

it("normalizes direct social URL variants", () => {
  expect(socialIdentity("https://www.instagram.com/_kimekomi/reel/Dg7NLBBotP9/?igsh=x")).toBe(socialIdentity("https://instagram.com/reel/Dg7NLBBotP9/"));
  expect(instagramCaptureTitle("https://www.instagram.com/_kimekomi/reel/Dg7NLBBotP9/")).toBe("Reel by @_kimekomi");
  for (const url of ["https://music.youtube.com/watch?v=abcdefghijk", "https://youtube.com/live/abcdefghijk", "https://youtu.be/abcdefghijk?t=10"]) expect(youtubeVideoId(url)).toBe("abcdefghijk");
  expect(youtubeVideoId("https://evil.test/youtube.com/watch?v=abcdefghijk")).toBeNull();
});

it("uses Instagram description when the canonical URL has no username", () => {
  expect(instagramCaptureTitle("https://instagram.com/reel/Dg7NLBBotP9/", "Instagram", undefined, "28K likes, 350 comments - _kimekomi on December 14, 2026: caption")).toBe("Reel by @_kimekomi");
  expect(instagramCaptureTitle("https://instagram.com/reel/Dg7NLBBotP9/", "Instagram")).toBe("Reel");
});
