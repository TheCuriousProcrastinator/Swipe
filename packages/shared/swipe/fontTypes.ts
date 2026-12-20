export const FONT_MIME_TYPES = ["font/ttf", "font/otf", "font/woff", "font/woff2"] as const;
export const MAX_FONT_BYTES = 16 * 1024 * 1024;
export const FONT_ACCEPT = ".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2";
export function fontMime(ext: string | undefined) {
  return FONT_MIME_TYPES.find(mime => mime === `font/${ext?.toLowerCase()}`);
}
export function isFontMime(mime: string | null | undefined) {
  return FONT_MIME_TYPES.some(value => value === mime);
}
export function isFontFile(file: { name: string; type: string }) {
  return isFontMime(file.type) || /\.(ttf|otf|woff2?)$/i.test(file.name);
}
export function isNativeVideoMime(mime: string | null | undefined) {
  return mime === "video/mp4" || mime === "video/quicktime";
}
export function isNativeVideoFile(file: { name: string; type: string }) {
  return isNativeVideoMime(file.type) || /\.(mp4|mov)$/i.test(file.name);
}
export function captureAssetType(mime: string): "image" | "pdf" | "font" | "video" {
  if (isNativeVideoMime(mime)) return "video";
  return isFontMime(mime) ? "font" : mime === "application/pdf" ? "pdf" : "image";
}
export function validFontSourceUrl(value: string) {
  if (value.length > 2048 || !/^https?:\/\//i.test(value)) return false;
  try { const url = new URL(value); return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password; } catch { return false; }
}
