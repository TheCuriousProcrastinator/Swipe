import { describe, expect, it, vi } from "vitest";
import { crc32, createImageZip, uniqueImageName, prepareImageZip, MAX_ZIP_BYTES } from "./downloadImageZip";

describe("image ZIP", () => {
  it("matches the standard CRC32 test vector", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("preserves names and handles case-insensitive duplicates and unsafe paths", () => {
    const used = new Set<string>();
    expect(uniqueImageName("design.JPG", "image/jpeg", 0, used)).toBe("design.JPG");
    expect(uniqueImageName("DESIGN.jpg", "image/jpeg", 1, used)).toBe("DESIGN (2).jpg");
    expect(uniqueImageName("../../a.png", "image/png", 2, used)).not.toMatch(/[\\/]/);
    expect(uniqueImageName("file.exe", "image/png", 3, used)).toBe("file.exe.png");
    expect(uniqueImageName("CON.png", "image/png", 4, used)).toBe("_CON.png");
  });
  it("writes stored data, CRC, directory and end record", async () => {
    const data = Uint8Array.of(10, 20, 30);
    const zip = await createImageZip([{name: "a.png", bytes: data}]).arrayBuffer();
    const v = new DataView(zip);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(14, true)).toBe(crc32(data));
    expect(Array.from(new Uint8Array(zip, 35, 3))).toEqual([10,20,30]);
    expect(v.getUint32(38, true)).toBe(0x02014b50);
    expect(v.getUint32(zip.byteLength - 22, true)).toBe(0x06054b50);
  });
  it("fetches same-origin assets in selection order", async () => {
    const fetcher = vi.fn(async () => new Response(Uint8Array.of(1,2,3), {headers: {"content-type":"image/png", "content-length":"3"}}));
    const zip = await prepareImageZip([{assetId:"abc",fileName:"first.png"},{assetId:"def",fileName:"second.png"}], fetcher as typeof fetch);
    expect(fetcher.mock.calls).toHaveLength(2);
    expect(fetcher).toHaveBeenNthCalledWith(1,"/api/assets/abc",expect.objectContaining({credentials:"same-origin",redirect:"error"}));
    expect(zip.type).toBe("application/zip");
  });
  it("rejects invalid IDs, oversized selections and unsuccessful downloads", async () => {
    const fetcher = vi.fn(async () => new Response("no", {status:403}));
    await expect(prepareImageZip([{assetId:"../x"}],fetcher as typeof fetch)).rejects.toThrow("Invalid image asset");
    await expect(prepareImageZip([{assetId:"x",size:MAX_ZIP_BYTES+1}],fetcher as typeof fetch)).rejects.toThrow("256 MiB");
    expect(fetcher).not.toHaveBeenCalled();
    await expect(prepareImageZip([{assetId:"x"}],fetcher as typeof fetch)).rejects.toThrow("No partial archive");
  });
  it("rejects incomplete or non-image responses", async () => {
    const incomplete = vi.fn(async () => new Response(Uint8Array.of(1), {headers:{"content-type":"image/png","content-length":"2"}}));
    await expect(prepareImageZip([{assetId:"x"}],incomplete as typeof fetch)).rejects.toThrow("incomplete");
    const html = vi.fn(async () => new Response("<html>", {headers:{"content-type":"text/html"}}));
    await expect(prepareImageZip([{assetId:"x"}],html as typeof fetch)).rejects.toThrow("No partial archive");
  });
});
