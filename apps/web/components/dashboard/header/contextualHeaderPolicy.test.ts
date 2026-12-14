import { describe, expect, it } from "vitest";
import { canStickContextualHeader } from "./contextualHeaderPolicy";

describe("contextual header stickiness", () => {
  it("keeps compact desktop headers visible", () => {
    expect(canStickContextualHeader(1440, 900, 49)).toBe(true);
    expect(canStickContextualHeader(1440, 900, 49, true)).toBe(true);
  });
  it("releases wrapped headers and short viewports", () => {
    expect(canStickContextualHeader(1440, 900, 90, true)).toBe(false);
    expect(canStickContextualHeader(1440, 600, 49)).toBe(false);
    expect(canStickContextualHeader(800, 900, 49)).toBe(false);
    expect(canStickContextualHeader(1100, 900, 49, true)).toBe(false);
    expect(canStickContextualHeader(1440, 900, 0)).toBe(false);
  });
});
