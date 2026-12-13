import { describe, expect, it } from "vitest";
import {
  scaledImageSize,
  previewNavigationKey,
  ZOOM_LEVELS,
  imagePreviewTitle,
  visiblePreviewAttachments,
  doubleClickZoomIndex,
  dragScrollPosition,
} from "./previewPresentation";

describe("image preview sizing", () => {
  const viewport = { width: 1000, height: 800 };

  it("fits landscape images without cropping", () => {
    expect(
      scaledImageSize({ width: 2000, height: 1000 }, viewport, 1),
    ).toEqual({ width: 1000, height: 500 });
  });

  it("fits portrait images without cropping", () => {
    expect(
      scaledImageSize({ width: 1000, height: 2000 }, viewport, 1),
    ).toEqual({ width: 400, height: 800 });
  });

  it("does not upscale small images in fit mode", () => {
    expect(
      scaledImageSize({ width: 320, height: 240 }, viewport, 1),
    ).toEqual({ width: 320, height: 240 });
  });

  it("preserves aspect ratio when zoomed", () => {
    expect(
      scaledImageSize({ width: 2000, height: 1000 }, viewport, 2),
    ).toEqual({ width: 2000, height: 1000 });
  });

  it("handles hidden or unmeasured viewports", () => {
    expect(
      scaledImageSize(
        { width: 1000, height: 1000 },
        { width: 0, height: 0 },
        1,
      ),
    ).toBeNull();
  });

  it("provides ordered zoom levels beginning with fit", () => {
    expect(ZOOM_LEVELS[0]).toBe(1);
    expect([...ZOOM_LEVELS].sort((a, b) => a - b))
      .toEqual([...ZOOM_LEVELS]);
  });
});

describe("preview navigation", () => {
  it("supports arrows and existing keyboard shortcuts", () => {
    expect(previewNavigationKey("ArrowLeft")).toBe("previous");
    expect(previewNavigationKey("ArrowRight")).toBe("next");
    expect(previewNavigationKey("k")).toBe("previous");
    expect(previewNavigationKey("j")).toBe("next");
  });

  it("continues to suppress conflicting grid shortcuts", () => {
    expect(previewNavigationKey("h")).toBe("consume");
    expect(previewNavigationKey("l")).toBe("consume");
    expect(previewNavigationKey("Enter")).toBeNull();
    expect(previewNavigationKey("ArrowUp")).toBeNull();
  });
});

describe("detail view polish", () => {
  it("hides missing and blank image titles", () => {
    expect(imagePreviewTitle(null)).toBeNull();
    expect(imagePreviewTitle(undefined)).toBeNull();
    expect(imagePreviewTitle("   ")).toBeNull();
  });

  it("preserves a saved image title", () => {
    expect(imagePreviewTitle(" Summer campaign ")).toBe("Summer campaign");
  });

  it("excludes the primary image but retains additional files", () => {
    const assets = [
      { id: "main", assetType: "bookmarkAsset" },
      { id: "extra", assetType: "userUploaded" },
    ];
    expect(visiblePreviewAttachments(assets, "main")).toEqual([
      assets[1],
    ]);
  });

  it("sorts attachments without mutating the original array", () => {
    const assets = [
      { id: "2", assetType: "userUploaded" },
      { id: "1", assetType: "bannerImage" },
    ];
    expect(visiblePreviewAttachments(assets)).toEqual([
      assets[1], assets[0],
    ]);
    expect(assets.map((asset) => asset.id)).toEqual(["2", "1"]);
  });

  it("toggles between fit and double zoom", () => {
    const index = doubleClickZoomIndex(0);
    expect(ZOOM_LEVELS[index]).toBe(2);
    expect(doubleClickZoomIndex(index)).toBe(0);
    expect(doubleClickZoomIndex(5)).toBe(0);
  });

  it("pans in the opposite direction of pointer movement", () => {
    expect(
      dragScrollPosition(
        { x: 100, y: 100, left: 200, top: 150 },
        { x: 150, y: 125 },
      ),
    ).toEqual({ left: 150, top: 125 });
  });

  it("clamps pan positions at the origin", () => {
    expect(
      dragScrollPosition(
        { x: 0, y: 0, left: 10, top: 10 },
        { x: 100, y: 100 },
      ),
    ).toEqual({ left: 0, top: 0 });
  });
});
