import { describe, expect, it } from "vitest";
import { collectionIconNames, collectionIconColors, collectionIconValue, parseCollectionIcon, zSwipeCollectionIcon } from "./collectionIcon";

describe("Swipe collection icon contract", () => {
  it("round trips each allowed icon and color; monochrome by default", () => {
    expect(collectionIconValue("folder")).toBe("folder:mono");
    for (const name of collectionIconNames) for (const color of collectionIconColors) {
      const value = collectionIconValue(name, color);
      expect(zSwipeCollectionIcon.safeParse(value).success).toBe(true);
      expect(parseCollectionIcon(value)).toEqual({ name, color });
    }
  });
  it.each([null, undefined, 42, {}, "📁", "folder", "folder:unknown", "unknown:mono", "folder:mono\n", "folder:mono:x", "__proto__:mono", "<svg>:mono"])("rejects non-contract values %j", value => {
    expect(parseCollectionIcon(value)).toBeNull();
  });
});
