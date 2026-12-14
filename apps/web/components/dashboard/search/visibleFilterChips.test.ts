import { describe, expect, it } from "vitest";
import { readVisualSearch } from "./visualSearchQuery";
import { visibleFilterChips } from "./visibleFilterChips";

function chips(query: string) {
  const state = readVisualSearch(query);
  if (!state) throw new Error("Expected visual search");
  return visibleFilterChips(state);
}

describe("compact search filter chips", () => {
  it.each(["", "is:media", "is:link", "is:text", "is:tagged", "-is:inlist"])("omits redundant chips for %s", query => {
    expect(chips(query)).toEqual({ groups: [], hasChips: false });
  });
  it.each(['tag:"Ads"', 'list:"Ads"', 'age:<7d', 'source:web', 'url:"example.com"'])("preserves actionable value chips for %s", query => {
    expect(chips(query).hasChips).toBe(true);
  });
  it("preserves advanced statuses that the toolbar does not show directly", () => {
    expect(chips("has:notes is:fav -is:archived")).toEqual({ groups: ["notes", "favorites", "archive"], hasChips: true });
  });
  it("preserves an explicit status when a named filter occupies the picker label", () => {
    expect(chips('is:tagged tag:"Ads"').groups).toEqual(["tags"]);
  });
});
