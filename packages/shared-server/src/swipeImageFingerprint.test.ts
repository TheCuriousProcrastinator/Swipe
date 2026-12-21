import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { swipeImageFingerprint, swipeFingerprintDistance } from "./swipeImageFingerprint";

async function fixture() {
  const pixels = Buffer.alloc(96 * 80);
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 96; x++) {
      pixels[y * 96 + x] = Math.round(128 + 65 * Math.sin(x / 13) + 45 * Math.cos(y / 11));
    }
  }
  return sharp(pixels, { raw: { width: 96, height: 80, channels: 1 } }).png().toBuffer();
}

describe("Swipe perceptual image fingerprint", () => {
  it("matches resized and recompressed images", async () => {
    const original = await fixture();
    const variant = await sharp(original).resize(192, 160).jpeg({ quality: 75 }).toBuffer();
    const a = await swipeImageFingerprint(original);
    const b = await swipeImageFingerprint(variant);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(b).toMatch(/^[0-9a-f]{16}$/);
    expect(swipeFingerprintDistance(a!, b!)).toBeLessThanOrEqual(4);
  });
  it("distinguishes an unrelated opposing luminance pattern", async () => {
    const original = await fixture();
    const pixels = Buffer.alloc(96 * 80);
    for (let y = 0; y < 80; y++) {
      for (let x = 0; x < 96; x++) {
        pixels[y * 96 + x] = Math.round(128 - 65 * Math.sin(x / 13) + 45 * Math.cos(y / 11));
      }
    }
    const other = await sharp(pixels, { raw: { width: 96, height: 80, channels: 1 } }).png().toBuffer();
    const a = await swipeImageFingerprint(original);
    const b = await swipeImageFingerprint(other);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(swipeFingerprintDistance(a!, b!)).toBeGreaterThan(16);
  });
  it("rejects flat and corrupt images", async () => {
    const flat = await sharp({ create: { width: 32, height: 32, channels: 3, background: "red" } }).png().toBuffer();
    expect(await swipeImageFingerprint(flat)).toBeNull();
    expect(await swipeImageFingerprint(Buffer.from("invalid"))).toBeNull();
  });
  it("counts differing bits and rejects invalid hashes", () => {
    expect(swipeFingerprintDistance("0000000000000000", "ffffffffffffffff")).toBe(64);
    expect(swipeFingerprintDistance("0000000000000000", "0000000000000003")).toBe(2);
    expect(() => swipeFingerprintDistance("bad", "0000000000000000")).toThrow();
  });
});
