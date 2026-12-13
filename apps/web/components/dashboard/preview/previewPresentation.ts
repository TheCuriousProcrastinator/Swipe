export const ZOOM_LEVELS = [1, 1.25, 1.5, 2, 3, 4] as const;

export interface ImageSize {
  width: number;
  height: number;
}

export function scaledImageSize(
  image: ImageSize,
  viewport: ImageSize,
  zoom: number,
): ImageSize | null {
  if (
    image.width <= 0 ||
    image.height <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return null;
  }

  const fit = Math.min(
    viewport.width / image.width,
    viewport.height / image.height,
    1,
  );

  return {
    width: image.width * fit * zoom,
    height: image.height * fit * zoom,
  };
}

export function previewNavigationKey(
  key: string,
): "previous" | "next" | "consume" | null {
  switch (key.toLowerCase()) {
    case "arrowleft":
    case "k":
      return "previous";
    case "arrowright":
    case "j":
      return "next";
    case "h":
    case "l":
      return "consume";
    default:
      return null;
  }
}

export function imagePreviewTitle(
  title: string | null | undefined,
): string | null {
  return title?.trim() || null;
}

export function visiblePreviewAttachments<
  T extends { id: string; assetType: string },
>(
  assets: readonly T[],
  primaryImageId?: string,
): T[] {
  return assets
    .filter((asset) => asset.id !== primaryImageId)
    .sort((a, b) => a.assetType.localeCompare(b.assetType));
}

export function doubleClickZoomIndex(current: number): number {
  return current === 0 ? ZOOM_LEVELS.indexOf(2) : 0;
}

export function dragScrollPosition(
  start: { x: number; y: number; left: number; top: number },
  pointer: { x: number; y: number },
) {
  return {
    left: Math.max(0, start.left + start.x - pointer.x),
    top: Math.max(0, start.top + start.y - pointer.y),
  };
}
