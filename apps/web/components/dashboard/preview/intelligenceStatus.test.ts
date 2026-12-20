import { describe, expect, it } from "vitest";
import { intelligenceStatus as status } from "./intelligenceStatus";
describe("editorial intelligence status", () => {
  it("does not queue disabled or unknown automatic analysis", () => {
    expect(status("pending", false, false, false, true)).toBe("Not analyzed");
    expect(status("pending", false, false, undefined, false)).toBe("Checking status");
  });
  it("shows eligible manual and automatic requests", () => {
    expect(status("pending", false, true, false, false)).toBe("Queued");
    expect(status("pending", false, false, true, true)).toBe("Waiting");
    expect(status("pending", false, true, undefined, false)).toBe("Queued");
  });
  it("preserves terminal and running states", () => {
    expect(status("running", false, false, false, false)).toBe("Analyzing");
    expect(status("failure", false, false, false, false)).toBe("Retry needed");
    expect(status("uncertain", false, false, false, false)).toBe("Retry needed");
    expect(status("success", true, false, false, false)).toBe("Analyzed");
  });
});
