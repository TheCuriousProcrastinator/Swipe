import sharp from "sharp";

// Difference hash with a luminance deadband to suppress compression noise.
// Normalize EXIF orientation and exclude flat images.
export async function swipeImageFingerprint(input: Buffer): Promise<string | null> {
  try {
    const { data } = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate().flatten({ background: "#ffffff" }).greyscale()
      .resize(9, 8, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    if (data.length !== 72 || Math.max(...data) - Math.min(...data) < 16) return null;
    let hash = 0n;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        hash = (hash << 1n) | (data[y * 9 + x] - data[y * 9 + x + 1] > 4 ? 1n : 0n);
      }
    }
    return hash.toString(16).padStart(16, "0");
  } catch {
    return null;
  }
}

export function swipeFingerprintDistance(a: string, b: string): number {
  if (!/^[0-9a-f]{16}$/i.test(a) || !/^[0-9a-f]{16}$/i.test(b)) {
    throw new Error("Invalid image fingerprint");
  }
  let bits = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let distance = 0;
  while (bits) { bits &= bits - 1n; distance++; }
  return distance;
}
