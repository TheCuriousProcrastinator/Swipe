import { describe, expect, it } from "vitest";
import { parseSearchQuery } from "@karakeep/shared/searchQueryParser";

import {
  readVisualSearch,
  updateVisualSearch,
} from "./visualSearchQuery";

describe("visual search", () => {
  it("supports filter-only discovery", () => {
    expect(
      updateVisualSearch("", { kind: "type", value: "media" }),
    ).toBe("is:media");
  });

  it("preserves keywords and replaces the content type", () => {
    expect(
      updateVisualSearch("campaign is:link", {
        kind: "type",
        value: "media",
      }),
    ).toBe("campaign is:media");
  });

  it("removes the content type when All is selected", () => {
    expect(
      updateVisualSearch("campaign is:media #ads", {
        kind: "type",
        value: "all",
      }),
    ).toBe("campaign #ads");
  });

  it("combines multiple tags", () => {
    const result = updateVisualSearch("campaign #ads", {
      kind: "tag",
      value: "Print design",
    });

    expect(result).toBe('campaign #ads tag:"Print design"');
    expect(readVisualSearch(result!)?.tags).toEqual([
      "ads",
      "Print design",
    ]);
    expect(parseSearchQuery(result!).result).toBe("full");
  });

  it("recognizes both tag syntaxes", () => {
    expect(
      updateVisualSearch('campaign #"Print design"', {
        kind: "tag",
        value: "Print design",
      }),
    ).toBe("campaign");
  });

  it("supports collection names containing spaces", () => {
    const result = updateVisualSearch("campaign", {
      kind: "collection",
      value: "Vintage ads",
    });

    expect(result).toBe('campaign list:"Vintage ads"');
    expect(readVisualSearch(result!)?.collections).toEqual([
      "Vintage ads",
    ]);
  });

  it("toggles favorites without changing other terms", () => {
    expect(
      updateVisualSearch("campaign #ads is:fav", {
        kind: "flag",
        value: "is:fav",
      }),
    ).toBe("campaign #ads");
  });

  it("clears visual filters including dates but retains words", () => {
    expect(
      updateVisualSearch(
        'campaign is:media #ads list:"Print ads" is:fav after:2026-01-01',
        { kind: "clear" },
      ),
    ).toBe("campaign");
  });

  it("does not rewrite grouped Boolean queries", () => {
    for (const query of [
      "(#ads OR #design)",
      "#ads AND #design",
      "#ads OR #design",
    ]) {
      expect(
        updateVisualSearch(query, { kind: "clear" }),
      ).toBeNull();
    }
  });

  it("does not rewrite negative visual filters", () => {
    expect(readVisualSearch("-#ads")).toBeNull();
    expect(readVisualSearch("-is:media")).toBeNull();
    expect(readVisualSearch("-is:fav")?.flags).toEqual(["-is:fav"]);
  });

  it("does not rewrite incomplete quoted values", () => {
    expect(readVisualSearch('tag:"Print design')).toBeNull();
  });

  it("preserves parentheses inside quoted tag names", () => {
    const result = updateVisualSearch("", {
      kind: "tag",
      value: "Design (print)",
    });

    expect(result).toBe('tag:"Design (print)"');
    expect(readVisualSearch(result!)?.tags).toEqual([
      "Design (print)",
    ]);
  });

  it("rejects names that cannot be represented safely", () => {
    expect(
      updateVisualSearch("", {
        kind: "tag",
        value: 'A "quoted" name',
      }),
    ).toBeNull();
  });

  it("does not silently resolve conflicting content types", () => {
    expect(readVisualSearch("is:link is:media")).toBeNull();
  });

  it("exposes untagged and clears conflicting named tags", () => {
    const q=updateVisualSearch('campaign #ads tag:"Print design" is:media',{kind:"status",group:"tags",value:"no"});
    expect(q).toBe("campaign is:media -is:tagged");
    expect(parseSearchQuery("-is:tagged").matcher).toEqual({type:"tagged",tagged:false});
    expect(updateVisualSearch(q!,{kind:"tag",value:"ads"})).toBe('campaign is:media tag:"ads"');
  });
  it("supports removing tag constraints without removing unrelated filters",()=>{
    expect(updateVisualSearch("#ads is:tagged is:fav",{kind:"status",group:"tags",value:"any"})).toBe("is:fav");
    expect(updateVisualSearch("#ads #design is:fav",{kind:"status",group:"tags",value:"any"})).toBe("is:fav");
  });
  it("switches manual collection presence and named collection filters",()=>{
    const q=updateVisualSearch('list:"Ads" #ads',{kind:"status",group:"collections",value:"no"});
    expect(q).toBe("#ads -is:inlist");
    expect(parseSearchQuery("-is:inlist").matcher).toEqual({type:"inlist",inList:false});
    expect(updateVisualSearch(q!,{kind:"collection",value:"Design"})).toBe('#ads list:"Design"');
  });
  it("replaces negative and positive boolean filters",()=>{
    expect(updateVisualSearch("is:fav -has:notes !is:archived",{kind:"status",group:"favorites",value:"no"})).toBe("-has:notes !is:archived -is:fav");
    expect(readVisualSearch("!is:archived -has:notes")?.flags).toEqual(["-is:archived","-has:notes"]);
    expect(readVisualSearch("is:fav -is:fav")).toBeNull();
    expect(readVisualSearch("#ads -is:tagged")).toBeNull();
  });
  it("does not combine broken link status with media",()=>{
    expect(updateVisualSearch("is:media #ads",{kind:"status",group:"links",value:"yes"})).toBe("#ads is:link is:broken");
    expect(updateVisualSearch("is:link is:broken #ads",{kind:"type",value:"text"})).toBe("#ads is:text");
  });
  it("replaces dates atomically and preserves keywords",()=>{
    const q=updateVisualSearch("campaign age:<7d #ads",{kind:"date",value:{after:"2026-12-01",before:"2026-12-13"}});
    expect(q).toBe("campaign #ads after:2026-12-01 before:2026-12-13");
    expect(readVisualSearch(q!)?.date).toEqual({after:"2026-12-01",before:"2026-12-13"});
    expect(updateVisualSearch(q!,{kind:"date",value:{age:"<30d"}})).toBe("campaign #ads age:<30d");
    expect(updateVisualSearch(q!,{kind:"date",value:{}})).toBe("campaign #ads");
  });
  it("rejects impossible and malformed dates",()=>{
    for(const value of [{after:"2026-02-30"},{after:"2026-12-13",before:"2026-12-01"},{age:"<7d",after:"2026-12-01"}]) expect(updateVisualSearch("",{kind:"date",value})).toBeNull();
    expect(readVisualSearch("age:<7d after:2026-01-01")).toBeNull();
  });
  it("supports source and URL constraints, without accepting injected syntax",()=>{
    const q=updateVisualSearch("#ads source:web",{kind:"source",value:"extension"});
    expect(q).toBe("#ads source:extension");
    expect(updateVisualSearch(q!,{kind:"url",value:"instagram.com"})).toBe('#ads source:extension url:"instagram.com"');
    expect(updateVisualSearch(q!,{kind:"url",value:'x" OR #ads'})).toBeNull();
    expect(updateVisualSearch(q!,{kind:"source",value:"unknown"})).toBeNull();
  });
  it("clears all new visual filters but preserves advanced terms",()=>{
    expect(updateVisualSearch('campaign -is:tagged -is:inlist -has:notes -is:fav -is:archived age:<7d source:web url:"instagram.com" title:poster',{kind:"clear"})).toBe("campaign title:poster");
  });
});
