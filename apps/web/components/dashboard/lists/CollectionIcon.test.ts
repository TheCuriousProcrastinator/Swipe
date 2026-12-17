import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CollectionIcon, collectionColorClasses } from "./CollectionIcon";
import { collectionIconNames } from "@karakeep/shared/swipe/collectionIcon";

describe("CollectionIcon rendering", () => {
  it("renders every allowlisted glyph without exposing a raw identifier", () => {
    for (const name of collectionIconNames) {
      const markup = renderToStaticMarkup(createElement(CollectionIcon, { list: { icon: "📁", swipeIcon: `${name}:mono` } }));
      expect(markup).toContain("<svg");
      expect(markup).toContain(`data-swipe-collection-icon="${name}"`);
      expect(markup).toContain('data-swipe-icon-color="mono"');
      expect(markup).not.toContain("📁");
    }
  });
  it("preserves emoji and falls back for invalid stored metadata", () => {
    for (const swipeIcon of [null, undefined, "unknown:mono"]) {
      expect(renderToStaticMarkup(createElement(CollectionIcon, { list: { icon: "🎬", swipeIcon } }))).toContain("🎬");
    }
  });
  it("uses adaptive color classes and no fixed monochrome color", () => {
    expect(collectionColorClasses.mono).toBe("text-current");
    for (const [key, value] of Object.entries(collectionColorClasses)) if (key !== "mono") expect(value).toContain("dark:text-");
    const markup = renderToStaticMarkup(createElement(CollectionIcon, { list: { swipeIcon: "camera:sage" } }));
    expect(markup).toContain('data-swipe-icon-color="sage"');
    expect(markup).toContain("dark:text-[#a7be96]");
  });
});
