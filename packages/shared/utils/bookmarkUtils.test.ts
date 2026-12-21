import { describe, expect, it } from "vitest";

import type { ZBookmark } from "../types/bookmarks";
import { BookmarkTypes } from "../types/bookmarks";
import {
  getBookmarkDisplayTitle,
  getBookmarkRefreshInterval,
  getTextDisplayTitle,
} from "./bookmarkUtils";

describe("getTextDisplayTitle", () => {
  it("uses the first non-empty line", () => {
    expect(getTextDisplayTitle("\n\n  \nFirst line\nSecond line")).toBe(
      "First line",
    );
  });

  it.each([
    ["# Heading", "Heading"],
    ["### Sub heading", "Sub heading"],
    ["> quoted", "quoted"],
    ["- item", "item"],
    ["* item", "item"],
    ["1. item", "item"],
    ["- [ ] todo", "todo"],
    ["- [x] done", "done"],
    ["**bold** and *italic*", "bold and italic"],
    ["__bold__ and _italic_", "bold and italic"],
    ["some `code` here", "some code here"],
    ["~~gone~~ kept", "gone kept"],
    ["[a link](https://example.com) here", "a link here"],
    ["![alt text](https://example.com/a.png)", "alt text"],
  ])("strips markers from %s", (input, expected) => {
    expect(getTextDisplayTitle(input)).toBe(expected);
  });

  it("leaves underscores and asterisks inside words alone", () => {
    expect(getTextDisplayTitle("snake_case_name and 2*3*4")).toBe(
      "snake_case_name and 2*3*4",
    );
  });

  it("skips fences and horizontal rules", () => {
    expect(getTextDisplayTitle("```ts\nconst a = 1;\n```")).toBe(
      "const a = 1;",
    );
    expect(getTextDisplayTitle("---\nAfter the rule")).toBe("After the rule");
  });

  it("truncates long lines with an ellipsis", () => {
    expect(getTextDisplayTitle("a".repeat(200), 10)).toBe(`${"a".repeat(10)}…`);
  });

  it("returns null when there's no text", () => {
    expect(getTextDisplayTitle("")).toBeNull();
    expect(getTextDisplayTitle("  \n\n---\n")).toBeNull();
  });
});

describe("getBookmarkDisplayTitle", () => {
  const withContent = (content: unknown, title: string | null = null) =>
    ({ title, content }) as unknown as ZBookmark;

  it("uses the original video filename unless a custom title is set", () => {
    const video = { type: BookmarkTypes.ASSET, assetType: "video", fileName: "insta 1.mp4" };
    expect(getBookmarkDisplayTitle(withContent(video))).toBe("insta 1.mp4");
    expect(getBookmarkDisplayTitle(withContent(video, "  "))).toBe("insta 1.mp4");
    expect(getBookmarkDisplayTitle(withContent(video, "My reel"))).toBe("My reel");
  });

  it("prefers the bookmark's own title", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({ type: BookmarkTypes.TEXT, text: "First line" }, "Mine"),
      ),
    ).toBe("Mine");
  });

  it("names an untitled note after its first line", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({
          type: BookmarkTypes.TEXT,
          text: "# UX review g6qqdx\nThe rest of it",
        }),
      ),
    ).toBe("UX review g6qqdx");
  });

  it("treats a blank title as no title", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({ type: BookmarkTypes.TEXT, text: "First line" }, "   "),
      ),
    ).toBe("First line");
    expect(
      getBookmarkDisplayTitle(
        withContent(
          { type: BookmarkTypes.LINK, url: "https://example.com" },
          "   ",
        ),
      ),
    ).toBe("https://example.com");
  });

  it("is null for a note with no text in it", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({ type: BookmarkTypes.TEXT, text: "" }),
      ),
    ).toBeNull();
  });

  it("falls back on a link's own title, then its URL", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({
          type: BookmarkTypes.LINK,
          title: "Crawled title",
          url: "https://example.com",
        }),
      ),
    ).toBe("Crawled title");
    expect(
      getBookmarkDisplayTitle(
        withContent({ type: BookmarkTypes.LINK, url: "https://example.com" }),
      ),
    ).toBe("https://example.com");
  });



  it("uses structured X text rather than copied browser metadata", () => {
    const url = "https://x.com/Chandan_blaster/status/2132258767282610265?utm_source=newsletter";
    const tweetData = {
      id: "2132258767282610265", name: "Chandan", username: "Chandan_blaster",
      avatar: null, text: "Hot take :\n\nTo keep up with AI, you need to be unemployed",
      date: "2026-12-13T23:38:00.000Z", media: [], quote: null,
    };
    const expected = "Hot take : To keep up with AI, you need to be unemployed";
    const pageTitle = `(5) Chandan on X: "${expected}" / X`;
    const link = { type: BookmarkTypes.LINK, url, title: pageTitle, tweetData };
    expect(getBookmarkDisplayTitle(withContent(link))).toBe(expected);
    expect(getBookmarkDisplayTitle(withContent(link, pageTitle))).toBe(expected);
    expect(getBookmarkDisplayTitle(withContent(link, pageTitle.replace("(5)", "(9)")))).toBe(expected);
    expect(getBookmarkDisplayTitle(withContent({...link, title: null}, pageTitle))).toBe(expected);
    expect(getBookmarkDisplayTitle(withContent(link, "My inspiration"))).toBe("My inspiration");
    expect(getBookmarkDisplayTitle(withContent({...link, tweetData: {...tweetData, text: "", media: [{kind:"photo", image:null, video:null, alt:""}]}}))).toBe("Post by Chandan (@Chandan_blaster)");
    expect(getBookmarkDisplayTitle(withContent({...link, tweetData: {...tweetData, text: "🙂".repeat(121)}}))).toBe("🙂".repeat(120) + "…");
    expect(getBookmarkDisplayTitle(withContent({...link, url: "https://example.com"}))).toBe(pageTitle);
    expect(getBookmarkDisplayTitle(withContent({...link, tweetData: null}))).toBe(pageTitle);
    expect(getBookmarkDisplayTitle(withContent({...link, url: "https://x.com/i/status/123"}))).toBe(pageTitle);
  });

  it("displays the creator for a recrawled Instagram reel with a copied browser title", () => {
    const link = { type: BookmarkTypes.LINK, url: "https://www.instagram.com/_kimekomi/reel/Dg7NLBBotP9/", title: "Reel by @_kimekomi", description: "28K likes, 351 comments - _kimekomi on December 14, 2026: ”Хороше відео вийшло!”", instagramTitle: "Reel by @_kimekomi" };
    expect(getBookmarkDisplayTitle(withContent(link, "(1) Instagram"))).toBe("Reel by @_kimekomi");
    expect(getBookmarkDisplayTitle(withContent(link, "My inspiration"))).toBe("My inspiration");
  });

  it("falls back on an asset's file name", () => {
    expect(
      getBookmarkDisplayTitle(
        withContent({ type: BookmarkTypes.ASSET, fileName: "scan.pdf" }),
      ),
    ).toBe("scan.pdf");
  });
});

describe("getBookmarkRefreshInterval", () => {
  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const link = (opts: {
    createdAt: Date;
    modifiedAt: Date | null;
    crawlStatus: "pending" | "success";
  }) =>
    ({
      id: "bookmark",
      createdAt: opts.createdAt,
      modifiedAt: opts.modifiedAt,
      taggingStatus: "success",
      summarizationStatus: "success",
      content: {
        type: BookmarkTypes.LINK,
        url: "https://example.com",
        crawlStatus: opts.crawlStatus,
      },
    }) as unknown as ZBookmark;

  it("polls a freshly created bookmark every second", () => {
    const now = new Date();
    expect(
      getBookmarkRefreshInterval(
        link({ createdAt: now, modifiedAt: now, crawlStatus: "pending" }),
      ),
    ).toBe(1000);
  });

  it("stops polling a bookmark that hasn't changed in a long time", () => {
    const longAgo = new Date(Date.now() - WEEK);
    expect(
      getBookmarkRefreshInterval(
        link({ createdAt: longAgo, modifiedAt: null, crawlStatus: "pending" }),
      ),
    ).toBe(false);
  });

  it("polls an old bookmark that was just modified (e.g. recrawled)", () => {
    expect(
      getBookmarkRefreshInterval(
        link({
          createdAt: new Date(Date.now() - WEEK),
          modifiedAt: new Date(),
          crawlStatus: "pending",
        }),
      ),
    ).toBe(1000);
  });

  it("doesn't poll a bookmark that's done loading", () => {
    const now = new Date();
    expect(
      getBookmarkRefreshInterval(
        link({ createdAt: now, modifiedAt: now, crawlStatus: "success" }),
      ),
    ).toBe(false);
  });
});
