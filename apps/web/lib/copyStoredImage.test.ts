import { afterEach, describe, expect, it, vi } from "vitest";
import { canCopyImage, copyStoredImage, isLocalImageAssetUrl } from "./copyStoredImage";

afterEach(() => vi.unstubAllGlobals());

function browser(write = vi.fn(async (_items: unknown[]) => {})) {
  const items: Record<string, Promise<Blob>>[] = [];
  class Item {
    constructor(data: Record<string, Promise<Blob>>) { items.push(data); }
    static supports(type: string) { return type === "image/png"; }
  }
  vi.stubGlobal("window", { isSecureContext: true });
  vi.stubGlobal("navigator", { clipboard: { write } });
  vi.stubGlobal("ClipboardItem", Item);
  return { items, write };
}

describe("stored image clipboard", () => {
  it("accepts only local asset paths", () => {
    expect(isLocalImageAssetUrl("/api/assets/abc_123-4")).toBe(true);
    for (const path of ["https://example.com/a.png", "//example.com/api/assets/x", "/api/assets/x?x=1", "/api/assets/../x", "/api/assets/x/y", "/api/assets/"]) {
      expect(isLocalImageAssetUrl(path)).toBe(false);
    }
  });
  it("reports unavailable clipboard support", () => {
    browser();
    vi.stubGlobal("window", { isSecureContext: false });
    expect(canCopyImage()).toBe(false);
  });
  it("rejects external URLs before fetching", async () => {
    const { write } = browser();
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(copyStoredImage("https://example.com/image.png")).rejects.toThrow("Only stored images");
    expect(fetcher).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });
  it("starts clipboard write immediately and rejects non-image responses", async () => {
    const { items, write } = browser();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not an image", { headers: { "content-type": "text/html" } })));
    const copying = copyStoredImage("/api/assets/abc");
    expect(write).toHaveBeenCalledTimes(1);
    expect(items[0]["image/png"]).toBeInstanceOf(Promise);
    await expect(copying).rejects.toThrow("format cannot be copied");
  });
  it("rejects oversized responses before decoding", async () => {
    browser();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("png", { headers: { "content-type": "image/png", "content-length": String(65 * 1024 * 1024) } })));
    await expect(copyStoredImage("/api/assets/abc")).rejects.toThrow("too large");
  });
  it("preserves PNG bytes and begins write before decoding resolves", async () => {
    const { write } = browser();
    const bytes = new Uint8Array([137, 80, 78, 71]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(bytes, { headers: { "content-type": "image/png" } })));
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 32; naturalHeight = 16; async decode() {} });
    const { items } = browser(write);
    await copyStoredImage("/api/assets/abc");
    expect(new Uint8Array(await (await items[0]["image/png"]).arrayBuffer())).toEqual(bytes);
  });
  it("converts JPEG to PNG at the original dimensions", async () => {
    const { items } = browser();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([255, 216]), { headers: { "content-type": "image/jpeg" } })));
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 640; naturalHeight = 480; async decode() {} });
    const drawImage = vi.fn();
    const png = new Blob(["converted"], { type: "image/png" });
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage }), toBlob(cb: (blob: Blob) => void) {
      expect(this.width).toBe(640); expect(this.height).toBe(480); cb(png);
    }};
    vi.stubGlobal("document", { createElement: () => canvas });
    await copyStoredImage("/api/assets/abc");
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(await items[0]["image/png"]).toBe(png);
    expect(canvas.width).toBe(0);
  });
});
