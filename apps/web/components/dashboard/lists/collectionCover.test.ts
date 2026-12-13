import { describe, expect, it } from "vitest";
import { selectCover } from "./collectionCover";

const candidates = [
  { id: "first", url: "/first", label: "First" },
  { id: "second", url: "/second", label: "Second" },
];

describe("collection cover selection", () => {
  it("uses the first available image automatically", () => {
    expect(selectCover(candidates, null)).toEqual(candidates[0]);
  });

  it("honors a selected image", () => {
    expect(selectCover(candidates, "second")).toEqual(candidates[1]);
  });

  it("falls back if the selected image is unavailable", () => {
    expect(selectCover(candidates, "missing")).toEqual(candidates[0]);
  });

  it("supports empty collections", () => {
    expect(selectCover([], null)).toBeNull();
  });
});
