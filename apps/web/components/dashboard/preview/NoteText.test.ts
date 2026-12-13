import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NoteText } from "./NoteText";

describe("NoteText", () => {
  it("renders Markdown headings, quotes and lists", () => {
    const html = renderToStaticMarkup(createElement(NoteText, { value: "## Core bit\n\n> A quote\n\n- One\n- Two", linksActive: false }));
    expect(html).toContain("<h2>Core bit</h2>");
    expect(html).toContain("<blockquote>");
    expect(html).toContain("<li>One</li>");
  });
  it("does not expose clipped links as keyboard targets", () => {
    const value = "[Example](https://example.com)";
    expect(renderToStaticMarkup(createElement(NoteText, { value, linksActive: false }))).not.toContain("<a ");
    expect(renderToStaticMarkup(createElement(NoteText, { value, linksActive: true }))).toContain('href="https://example.com"');
  });
  it("does not render raw HTML or load remote note images", () => {
    const value = "<script>alert(1)</script>\n\n![Photo](https://example.com/image.png)";
    const html = renderToStaticMarkup(createElement(NoteText, { value, linksActive: true }));
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("https://example.com/image.png");
    expect(html).toContain("[Image: Photo]");
  });
});
