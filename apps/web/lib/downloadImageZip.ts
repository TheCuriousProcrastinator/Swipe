// Browser-side, uncompressed ZIP: preserve exact original bytes, no server ZIP workload.
export const MAX_ZIP_BYTES = 256 * 1024 * 1024;
export const MAX_ZIP_IMAGES = 100;
const extensions: Record<string, readonly string[]> = {
  "image/png": ["png"], "image/jpeg": ["jpg", "jpeg", "jpe"],
  "image/webp": ["webp"], "image/gif": ["gif"], "image/avif": ["avif"],
  "image/bmp": ["bmp"], "image/tiff": ["tif", "tiff"],
  "image/svg+xml": ["svg"], "image/x-icon": ["ico"],
  "image/vnd.microsoft.icon": ["ico"], "image/heic": ["heic"], "image/heif": ["heif"],
};
const crcTable = Uint32Array.from({length: 256}, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});
export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (const byte of bytes) c = (c >>> 8) ^ crcTable[(c ^ byte) & 255]!;
  return (c ^ 0xffffffff) >>> 0;
}
export function uniqueImageName(name: string | null | undefined, mime: string, index: number, used: Set<string>) {
  const exts = extensions[mime];
  if (!exts) throw new Error("Unsupported image format in selection.");
  const safe = (name || "").normalize("NFC").replace(/[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g, "_").trim().replace(/^\.+|[. ]+$/g, "");
  const ext = safe.split(".").pop()?.toLowerCase() ?? "";
  const matches = safe.includes(".") && exts.includes(ext);
  const suffix = matches ? safe.slice(safe.lastIndexOf(".")) : `.${exts[0]}`;
  let stem = (matches ? safe.slice(0, -suffix.length) : safe).replace(/[. ]+$/g, "");
  stem = Array.from(stem || `image-${index + 1}`).slice(0, 120).join("");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem)) stem = `_${stem}`;
  let candidate = `${stem}${suffix}`;
  for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${suffix}`;
  used.add(candidate.toLowerCase());
  return candidate;
}
export interface ZipEntry { name: string; bytes: Uint8Array<ArrayBuffer> }
function header(size: number) {
  const bytes = new Uint8Array(size);
  return {bytes, view: new DataView(bytes.buffer)};
}
export function createImageZip(entries: ZipEntry[]): Blob {
  if (!entries.length || entries.length > MAX_ZIP_IMAGES) throw new Error("Invalid ZIP image count.");
  const chunks: BlobPart[] = [];
  const central: BlobPart[] = [];
  let offset = 0, centralSize = 0, total = 0;
  for (const { name, bytes } of entries) {
    total += bytes.length;
    if (!bytes.length || total > MAX_ZIP_BYTES) throw new Error("Image ZIP exceeds the 256 MiB limit.");
    const fileName = new TextEncoder().encode(name);
    if (!fileName.length || fileName.length > 65535 || /[\\/]/.test(name) || name === "." || name === "..") throw new Error("Invalid ZIP filename.");
    const crc = crc32(bytes);
    const local = header(30), dir = header(46);
    local.view.setUint32(0, 0x04034b50, true);
    local.view.setUint16(4, 20, true);
    local.view.setUint16(6, 0x0800, true); // UTF-8, stored (method 0)
    local.view.setUint16(12, 0x21, true); // DOS date 1980-01-01, no fabricated capture time
    local.view.setUint32(14, crc, true);
    local.view.setUint32(18, bytes.length, true);
    local.view.setUint32(22, bytes.length, true);
    local.view.setUint16(26, fileName.length, true);
    dir.view.setUint32(0, 0x02014b50, true);
    dir.view.setUint16(4, 20, true);
    dir.view.setUint16(6, 20, true);
    dir.view.setUint16(8, 0x0800, true);
    dir.view.setUint16(14, 0x21, true);
    dir.view.setUint32(16, crc, true);
    dir.view.setUint32(20, bytes.length, true);
    dir.view.setUint32(24, bytes.length, true);
    dir.view.setUint16(28, fileName.length, true);
    dir.view.setUint32(42, offset, true);
    chunks.push(local.bytes, fileName, bytes);
    central.push(dir.bytes, fileName);
    offset += local.bytes.length + fileName.length + bytes.length;
    centralSize += dir.bytes.length + fileName.length;
  }
  const end = header(22);
  end.view.setUint32(0, 0x06054b50, true);
  end.view.setUint16(8, entries.length, true);
  end.view.setUint16(10, entries.length, true);
  end.view.setUint32(12, centralSize, true);
  end.view.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, end.bytes], {type: "application/zip"});
}
export type SelectedImage = {assetId: string; fileName?: string | null; size?: number | null};
export async function prepareImageZip(images: SelectedImage[], fetchAsset: typeof fetch = fetch) {
  if (!images.length || images.length > MAX_ZIP_IMAGES) throw new Error("Select between 1 and 100 images per ZIP.");
  if (images.reduce((sum, image) => sum + Math.max(0, image.size ?? 0), 0) > MAX_ZIP_BYTES) throw new Error("Select fewer images (256 MiB maximum per ZIP).");
  const entries: ZipEntry[] = [];
  const used = new Set<string>();
  let total = 0;
  for (const [index, image] of images.entries()) {
    if (!/^[A-Za-z0-9_-]+$/.test(image.assetId)) throw new Error("Invalid image asset.");
    const res = await fetchAsset(`/api/assets/${image.assetId}`, {credentials: "same-origin", redirect: "error", signal: AbortSignal.timeout(120_000)});
    const mime = res.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    const declaredSize = Number(res.headers.get("content-length"));
    if (!res.ok || res.status !== 200 || !res.body || !extensions[mime] || declaredSize > MAX_ZIP_BYTES - total) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`Unable to retrieve image ${index + 1}, or ZIP size limit exceeded. No partial archive created.`);
    }
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (total + size > MAX_ZIP_BYTES) throw new Error("Select fewer images (256 MiB maximum per ZIP).");
        parts.push(value);
      }
    } catch (err) {
      await reader.cancel().catch(() => {});
      throw err;
    } finally { reader.releaseLock(); }
    if (!size || (res.headers.has("content-length") && declaredSize !== size)) throw new Error(`Image ${index + 1} was incomplete. No partial archive created.`);
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const part of parts) { bytes.set(part, at); at += part.byteLength; }
    entries.push({name: uniqueImageName(image.fileName, mime, index, used), bytes});
    total += size;
  }
  return createImageZip(entries);
}
export function saveImageZip(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Swipe-images-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60_000); }
}
