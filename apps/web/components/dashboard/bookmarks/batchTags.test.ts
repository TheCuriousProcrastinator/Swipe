import { describe, expect, it } from "vitest";
import { addBatchTag, removeBatchTag } from "./batchTags";

describe("batch capture tags", () => {
  it("preserves existing tag identifiers", () => {
    expect(
      addBatchTag([], { tagName: "ads", tagId: "existing-id" }),
    ).toEqual([
      { id: "existing-id", name: "ads", attachedBy: "human" },
    ]);
  });

  it("normalizes and deduplicates selected tags", () => {
    const tags = addBatchTag([], { tagName: "#design" });
    expect(addBatchTag(tags, { tagName: " design " })).toBe(tags);
    expect(tags[0].name).toBe("design");
  });

  it("removes a tag without modifying the other selections", () => {
    const first = addBatchTag([], { tagName: "ads" });
    const both = addBatchTag(first, { tagName: "typography" });
    expect(removeBatchTag(both, "typography")).toEqual(first);
  });

  it("rejects empty tags", () => {
    expect(addBatchTag([], { tagName: "###" })).toEqual([]);
  });
});
