import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { QuoteContent } from "./QuoteContent";

const exact = "\u201cYou\u2019re either remarkable or invisible. Make a choice.\u201d Seth Godin";

describe("editorial quote rendering", () => {
  it.each(["gallery", "detail", "list"] as const)("separates attribution in %s", variant => {
    const html = renderToStaticMarkup(createElement(QuoteContent, {variant, content:{type:BookmarkTypes.TEXT,text:exact}}));
    expect(html).toMatch(/<p[^>]*>You\u2019re either remarkable or invisible\. Make a choice\.<\/p>/);
    expect(html).toMatch(/<figcaption[^>]*>Seth Godin<\/figcaption>/);
    expect(html.match(/Seth Godin/g)).toHaveLength(1);
    expect(html).not.toContain("\u201d Seth Godin");
  });
  it("does not render a blank attribution for an anonymous quote", () => {
    const html = renderToStaticMarkup(createElement(QuoteContent, {content:{type:BookmarkTypes.TEXT,text:"An anonymous quote."}}));
    expect(html).not.toContain("<figcaption");
  });
});
