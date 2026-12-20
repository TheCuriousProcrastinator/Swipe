import { describe, expect, it } from "vitest";

import {
  defaultUserLocalSettings,
  galleryLayout,
  parseUserLocalSettings,
} from "./types";

describe("Swipe gallery defaults", () => {
  it("persists Clean independently of display preferences and reuses masonry geometry", () => {
    const settings = parseUserLocalSettings(JSON.stringify({ bookmarkGridLayout: "clean", showTitle: true, showTags: true, showNotes: true, gridColumns: 4 }));
    expect(settings).toMatchObject({ bookmarkGridLayout: "clean", showTitle: true, showTags: true, showNotes: true, gridColumns: 4 });
    expect(galleryLayout("clean")).toBe("masonry");
    for (const mode of ["masonry", "grid", "list", "compact"] as const) expect(galleryLayout(mode)).toBe(mode);
  });
  it("starts with a dense masonry gallery and dialog capture", () => {
    expect(defaultUserLocalSettings()).toMatchObject({
      bookmarkGridLayout: "masonry",
      gridColumns: 5,
      showNewItemCard: false,
      showTags: false,
    });
  });

  it("preserves explicitly saved display preferences", () => {
    expect(
      parseUserLocalSettings(JSON.stringify({
        gridColumns: 3,
        showNewItemCard: true,
        showTags: true,
        bookmarkGridLayout: "list",
      })),
    ).toMatchObject({
      gridColumns: 3,
      showNewItemCard: true,
      showTags: true,
      bookmarkGridLayout: "list",
    });
  });
});
