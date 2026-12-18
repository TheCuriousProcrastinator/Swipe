import { describe, expect, it } from "vitest";
import { collectionTags, matchingTag, recentTags, tagCounts, tagTargets, tagKey } from "./quickTags";
import type { TagTarget } from "./quickTags";
const tag = { id: "a", name: "Advertising" };
const targets: TagTarget[] = [
  { id: "human", tags: [{...tag, attachedBy: "human"}] },
  { id: "legacy", tags: [{...tag, attachedBy: "ai"}] },
  { id: "empty", tags: [] },
];
describe("quick tagging", () => {
  it("uses normalized case insensitive matching before creating", () => {
    expect(tagKey(" ##Advertising ")).toBe("advertising");
    expect(matchingTag([tag], "advertising")).toEqual(tag);
    expect(matchingTag([tag], "retro")).toBeUndefined();
  });
  it("distinguishes manual, historical and missing memberships", () => {
    expect(tagCounts(targets, tag)).toEqual({manual: 1, legacy: 1, missing: 1});
    expect(tagTargets(targets, tag, "add")).toEqual(["empty"]);
    expect(tagTargets(targets, tag, "remove")).toEqual(["human"]);
  });
  it("deduplicates and bounds recent tags", () => {
    expect(recentTags(["a","b","c"],"b")).toEqual(["b","a","c"]);
    expect(recentTags(Array.from({length:20},(_,i)=>String(i)),"new")).toHaveLength(12);
  });
  it("ranks collection tags from manual assignments only", () => {
    expect(collectionTags(targets,new Set())).toEqual([expect.objectContaining(tag)]);
    expect(collectionTags(targets,new Set(["a"]))).toEqual([]);
    expect(collectionTags([targets[1]],new Set())).toEqual([]);
  });
});
