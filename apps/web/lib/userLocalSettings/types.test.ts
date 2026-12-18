import { describe, expect, it } from "vitest";

import {
  defaultUserLocalSettings,
  parseUserLocalSettings,
} from "./types";

describe("Swipe gallery defaults", () => {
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
