import { describe, expect, it } from "vitest";
import { DEFAULT_SAMPLE, DEFAULT_LINE_HEIGHT, MIN_LINE_HEIGHT, MAX_LINE_HEIGHT, fontMetadataRows } from "./fontPreviewPresentation";

describe("font preview presentation", () => {
  it("uses generous default leading with room to adjust", () => {
    expect(DEFAULT_LINE_HEIGHT).toBeGreaterThan(1.25);
    expect(DEFAULT_LINE_HEIGHT).toBeGreaterThan(MIN_LINE_HEIGHT);
    expect(DEFAULT_LINE_HEIGHT).toBeLessThan(MAX_LINE_HEIGHT);
    expect(DEFAULT_SAMPLE.split("\n")).toHaveLength(4);
  });
  it("retains embedded values and URL punctuation", () => {
    expect(fontMetadataRows("Family: Demo\nLicense URL: https://example.com:443/a\nCopyright: A: B")).toEqual([{label:"Family",value:"Demo"},{label:"License URL",value:"https://example.com:443/a"},{label:"Copyright",value:"A: B"}]);
  });
  it("handles missing and unstructured metadata", () => {
    expect(fontMetadataRows(null)).toEqual([]);
    expect(fontMetadataRows("\nUnstructured\n")).toEqual([{label:"Metadata",value:"Unstructured"}]);
  });
});
