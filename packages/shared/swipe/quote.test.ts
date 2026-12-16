import { describe, expect, it } from "vitest";
import { BookmarkTypes, type ZBookmark } from "../types/bookmarks";
import { isQuoteBookmark, quoteDisplayText, legacyQuotation, quotePresentation } from "./quote";

function note(textKind: "note" | "quote" | null, tags: string[] = []) {
  return {content:{type:BookmarkTypes.TEXT,text:"A quote",textKind},tags:tags.map(name=>({name}))} as unknown as Pick<ZBookmark,"content"|"tags">;
}

describe("quote presentation", () => {
  it("preserves legacy quote tags without changing untagged notes", () => {
    expect(isQuoteBookmark(note(null,[" Quotes "]))).toBe(true);
    expect(isQuoteBookmark(note(null))).toBe(false);
  });
  it("prefers an explicit presentation to tags", () => {
    expect(isQuoteBookmark(note("note",["quote"]))).toBe(false);
    expect(isQuoteBookmark(note("quote"))).toBe(true);
  });
  it("never turns a website into a quote", () => {
    expect(isQuoteBookmark({...note(null,["quote"]),content:{type:BookmarkTypes.LINK,url:"https://example.com"}})).toBe(false);
  });
});


describe("editorial quote punctuation", () => {
  it.each([
    ["\u201cA quote\u201d", "A quote"],
    ['"A quote"', "A quote"],
    ["\u00ab\u0426\u0438\u0442\u0430\u0442\u0430\u00bb", "\u0426\u0438\u0442\u0430\u0442\u0430"],
    ["\u201eA quote\u201c", "A quote"],
    ["\u201cFirst line\n\nSecond line\u201d", "First line\n\nSecond line"],
    ["\u201cOuter \u201cinner\u201d quote\u201d", "Outer \u201cinner\u201d quote"],
    ["\u201cA \u2018nested\u2019 quote\u201d", "A \u2018nested\u2019 quote"],
    ["A normal quote", "A normal quote"],
    ["\u201cFirst\u201d and \u201cSecond\u201d", "\u201cFirst\u201d and \u201cSecond\u201d"],
    ['"First" and "Second"', '"First" and "Second"'],
    ["\u201cUnmatched", "\u201cUnmatched"],
    ["\u201cA quote\u201d Seth Godin", "\u201cA quote\u201d Seth Godin"],
    ["\u201c \u201d", "\u201c \u201d"],
    ["\u201c\u201d", "\u201c\u201d"],
    ["", ""],
    ["\u201cOuter \u201cUnbalanced\u201d", "\u201cOuter \u201cUnbalanced\u201d"],
    ["  \u201cA quote\u201d  ", "A quote"],
    ["'Single quotes'", "'Single quotes'"],
    ["\u201c**Emphasis**\u201d", "**Emphasis**"],
  ])("normalizes only display punctuation: %j", (input, expected) => {
    expect(quoteDisplayText(input)).toBe(expected);
  });
});


describe("legacy quotation recognition", () => {
  const exact = "\u201cYou\u2019re either remarkable or invisible. Make a choice.\u201d Seth Godin";
  const body = "You\u2019re either remarkable or invisible. Make a choice.";
  const legacy = (text: string, kind: "note" | "quote" | null = null, tags: string[] = []) => {
    const bookmark = note(kind, tags);
    return {...bookmark, content: {type:BookmarkTypes.TEXT as const, text, textKind:kind}};
  };
  it("recognizes the exact previously unclassified Seth Godin note", () => {
    expect(isQuoteBookmark(legacy(exact))).toBe(true);
    expect(quotePresentation(exact)).toEqual({text:body,author:"Seth Godin"});
    expect(legacy(exact).content.text).toBe(exact);
  });
  it("honors explicit note and quote choices over inference and tags", () => {
    expect(isQuoteBookmark(legacy(exact,"note",["quote"]))).toBe(false);
    expect(isQuoteBookmark(legacy("Plain text","quote"))).toBe(true);
    expect(quotePresentation(exact,"  Custom author  ")).toEqual({text:body,author:"Custom author"});
  });
  it("keeps the existing anonymous Russian quote intact", () => {
    const text="\u043a\u0442\u043e \u043c\u043e\u0436\u0435\u0442 \u0431\u0440\u043e\u0441\u0438\u0442\u044c \u0442\u043e \u0447\u0442\u043e \u043b\u044e\u0431\u0438\u0442 - \u0442\u043e\u0442 \u043d\u0438 \u043e\u0442 \u0447\u0435\u0433\u043e \u043d\u0435 \u0437\u0430\u0432\u0438\u0441\u0438\u0442";
    expect(isQuoteBookmark(legacy(text,null,["quote"]))).toBe(true);
    expect(quotePresentation(text)).toEqual({text,author:null});
    expect(isQuoteBookmark(legacy(text))).toBe(false);
  });
  it.each([
    ['"One useful sentence."',null],
    ["\u201cFirst line.\nSecond line.\u201d\n- Jane Doe","Jane Doe"],
    ["\u00abOne useful sentence.\u00bb Jane Doe","Jane Doe"],
    ["\u201cOne \u201cinner\u201d useful sentence.\u201d J. R. Smith","J. R. Smith"],
  ] as [string, string | null][])("accepts a whole sentence with optional attribution: %j",(text,author)=>{
    expect(isQuoteBookmark(legacy(text))).toBe(true);
    expect(legacyQuotation(text)?.author).toBe(author);
  });
  it.each([
    'A normal note', '"zero aesthetic"', '"A book title" Jane Doe',
    '"hello"', '"One useful sentence." and another thought.',
    '"One useful sentence." https://example.com',
    '"One useful sentence." Jane Doe\nMy notes',
    '"One useful sentence." "Another sentence."',
    'My comment: "One useful sentence." Jane Doe',
    '"One useful sentence. Jane Doe',
    '"One useful sentence." [Jane Doe](https://example.com)',
  ])("does not reinterpret ambiguous notes: %j",text=>{
    expect(isQuoteBookmark(legacy(text))).toBe(false);
    expect(legacyQuotation(text)).toBeNull();
  });
});


describe("mixed gallery quote parser regression", () => {
  it.each([undefined, null, 42, {}, [], true])("ignores non-text input %j", value => {
    expect(legacyQuotation(value)).toBeNull();
  });
});
