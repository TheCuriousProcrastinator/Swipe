// Copy only locally stored assets, not remote thumbnails or bookmark URLs.
const MAX_BYTES = 64 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const PNG = "image/png";
const RASTER_TYPES = new Set([PNG, "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/x-icon", "image/vnd.microsoft.icon"]);

export function isLocalImageAssetUrl(src: string): boolean {
  return /^\/api\/assets\/[A-Za-z0-9_-]+$/.test(src);
}

export function canCopyImage(): boolean {
  return typeof window !== "undefined" && window.isSecureContext &&
    typeof ClipboardItem !== "undefined" &&
    typeof navigator.clipboard?.write === "function" &&
    (typeof ClipboardItem.supports !== "function" || ClipboardItem.supports(PNG));
}

async function readImage(src: string): Promise<Blob> {
  const response = await fetch(src, { credentials: "same-origin", redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error("Unable to retrieve the image.");
  const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!RASTER_TYPES.has(type)) throw new Error("This image format cannot be copied. Download the original instead.");
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("Image is too large to copy. Download the original instead.");
  if (!response.body) throw new Error("Image is unavailable.");
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw new Error("Image is too large to copy. Download the original instead.");
      chunks.push(new Uint8Array(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (!total) throw new Error("Image is empty.");
  return new Blob(chunks, { type });
}

async function toClipboardPng(src: string): Promise<Blob> {
  const original = await readImage(src);
  const url = URL.createObjectURL(original);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height || width * height > MAX_PIXELS) throw new Error("Image is too large or invalid. Download the original instead.");
    // PNG can be copied without a lossy re-encode. Other raster formats use
    // the original pixel dimensions, with the browser's orientation handling.
    if (original.type === PNG) return original;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image conversion is unavailable.");
      context.drawImage(image, 0, 0);
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Image conversion failed.")), PNG);
      });
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Call directly inside the click handler. In Safari the write must begin
// before asynchronous fetching/decoding, using a promise-valued ClipboardItem.
export async function copyStoredImage(src: string): Promise<void> {
  if (!isLocalImageAssetUrl(src)) throw new Error("Only stored images can be copied.");
  if (!canCopyImage()) throw new Error("Image clipboard is unavailable in this browser.");
  const png = toClipboardPng(src);
  // Handle rejection even if the browser refuses the clipboard write first.
  void png.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ [PNG]: png })]);
  await png;
}
