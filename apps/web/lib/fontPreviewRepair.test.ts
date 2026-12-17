import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPreviewFont, repairLegacyFontPreview } from "./fontPreviewRepair";

// Synthetic SFNT table directory + 3-segment format-4 cmap. No third-party glyphs.
// These are structural fixtures for the repair, not installable fonts.
function fixture(bad = true) {
  const bytes = new ArrayBuffer(168);
  const v = new DataView(bytes);
  v.setUint32(0, 0x00010000); v.setUint16(4, 3);
  v.setUint32(12, 0x636d6170); v.setUint32(20, 60); v.setUint32(24, 52);
  v.setUint32(28, 0x676c7966); v.setUint32(36, 112); v.setUint32(40, 0);
  v.setUint32(44, 0x68656164); v.setUint32(52, 112); v.setUint32(56, 54);
  v.setUint16(62, 1); v.setUint16(64, 3); v.setUint16(66, 1); v.setUint32(68, 12);
  const p = 72;
  v.setUint16(p, 4); v.setUint16(p+2, 40); v.setUint16(p+6, 6);
  v.setUint16(p+8, 4); v.setUint16(p+10, 1); v.setUint16(p+12, bad ? 1 : 2);
  v.setUint16(p+14, 65); v.setUint16(p+16, 90); v.setUint16(p+18, 0xffff);
  v.setUint16(p+22, 65); v.setUint16(p+24, 90); v.setUint16(p+26, 0xffff);
  v.setUint16(p+28, 1); v.setUint16(p+30, 2); v.setUint16(p+32, 1);
  v.setUint32(124, 0x5f0f3cf5);
  return bytes;
}
function sum(bytes: ArrayBuffer) {
  const view = new DataView(bytes);
  let sum = 0;
  for (let i=0;i<bytes.byteLength;i+=4) sum = (sum+view.getUint32(i))>>>0;
  return sum;
}

afterEach(() => vi.unstubAllGlobals());

describe("legacy font preview repair", () => {
  it("repairs the derived header and checksums without touching mapping data or source", () => {
    const bytes = fixture(); const before = bytes.slice(0);
    const result = repairLegacyFontPreview(bytes)!;
    expect(result).not.toBeNull();
    expect(new DataView(result).getUint16(84)).toBe(2);
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array(before));
    expect(new Uint8Array(result.slice(86,112))).toEqual(new Uint8Array(before.slice(86,112)));
    expect(sum(result)).toBe(0xb1b0afba);
    expect(repairLegacyFontPreview(result)).toBeNull();
  });
  it("does not rewrite valid, compressed, truncated or overlapping structures", () => {
    expect(repairLegacyFontPreview(fixture(false))).toBeNull();
    expect(repairLegacyFontPreview(fixture().slice(0,100))).toBeNull();
    const unsupported=fixture(); new DataView(unsupported).setUint32(0,0x774f4632);
    expect(repairLegacyFontPreview(unsupported)).toBeNull();
    const overlapping=fixture(); new DataView(overlapping).setUint32(52,108);
    expect(repairLegacyFontPreview(overlapping)).toBeNull();
    const invalid=fixture(); new DataView(invalid).setUint16(78,0);
    expect(repairLegacyFontPreview(invalid)).toBeNull();
  });
  it("tries the original first and only retries a repairable failure", async () => {
    const original = fixture(); const signal = new AbortController().signal;
    const load = vi.fn().mockRejectedValueOnce(new Error("invalid font")).mockResolvedValueOnce({ status: "loaded" });
    const calls: ArrayBuffer[] = [];
    vi.stubGlobal("FontFace", class { constructor(_name: string, bytes: ArrayBuffer) { calls.push(bytes); } load = load; });
    await expect(loadPreviewFont("fixture", original, signal)).resolves.toMatchObject({status:"loaded"});
    expect(calls).toHaveLength(2); expect(calls[0]).toBe(original);
    expect(new DataView(calls[1]).getUint16(84)).toBe(2);
    load.mockResolvedValueOnce({ status: "loaded" });
    await loadPreviewFont("fixture", original, signal);
    expect(calls).toHaveLength(3);
    load.mockRejectedValueOnce(new Error("invalid font"));
    await expect(loadPreviewFont("fixture", fixture(false), signal)).rejects.toThrow("invalid font");
    expect(calls).toHaveLength(4);
    const abort = new AbortController(); abort.abort();
    load.mockRejectedValueOnce(new Error("aborted"));
    await expect(loadPreviewFont("fixture", original, abort.signal)).rejects.toThrow("aborted");
    expect(calls).toHaveLength(5);
  });
});
