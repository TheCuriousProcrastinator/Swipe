// Some legacy TrueType fonts have a malformed, redundant format-4 cmap
// search header. Repair only those derived fields, on a private preview copy.
// FontFace still performs normal browser validation on both attempts.
const MAX_BYTES = 16 * 1024 * 1024;

function checksum(view: DataView, start: number, length: number) {
  let sum = 0;
  for (let i = 0; i < length; i += 4) {
    let word = 0;
    for (let j = 0; j < 4; j++) {
      word = word * 256 + (i + j < length ? view.getUint8(start + i + j) : 0);
    }
    sum = (sum + word) >>> 0;
  }
  return sum;
}

export function repairLegacyFontPreview(original: ArrayBuffer): ArrayBuffer | null {
  if (original.byteLength < 12 || original.byteLength > MAX_BYTES) return null;
  const src = new DataView(original);
  // Only standalone uncompressed TrueType SFNT. No WOFF, TTC or CFF rewriting.
  if (src.getUint32(0) !== 0x00010000 && src.getUint32(0) !== 0x74727565) return null;
  const count = src.getUint16(4);
  const directoryEnd = 12 + count * 16;
  if (!count || count > 256 || directoryEnd > src.byteLength) return null;
  const tables = new Map<number, { record: number; offset: number; length: number }>();
  for (let record = 12; record < directoryEnd; record += 16) {
    const tag = src.getUint32(record);
    const offset = src.getUint32(record + 8);
    const length = src.getUint32(record + 12);
    if (tables.has(tag) || offset > src.byteLength || length > src.byteLength - offset ||
      (length > 0 && (offset < directoryEnd || offset % 4 !== 0))) return null;
    tables.set(tag, { record, offset, length });
  }
  const ranges = [...tables.values()].filter(t => t.length > 0).sort((a,b) => a.offset - b.offset);
  if (ranges.some((t,i) => i > 0 && ranges[i-1].offset + ranges[i-1].length > t.offset)) return null;
  const cmap = tables.get(0x636d6170); // cmap
  const head = tables.get(0x68656164); // head
  if (!cmap || cmap.length < 4 || !head || head.length < 54 || src.getUint32(head.offset + 12) !== 0x5f0f3cf5 || !tables.has(0x676c7966)) return null;
  const end = cmap.offset + cmap.length;
  const subtables = src.getUint16(cmap.offset + 2);
  const recordsEnd = 4 + 8 * subtables;
  if (src.getUint16(cmap.offset) !== 0 || !subtables || subtables > 256 || recordsEnd > cmap.length) return null;
  const offsets = new Set<number>();
  for (let i = 0; i < subtables; i++) {
    const offset = src.getUint32(cmap.offset + 4 + 8 * i + 4);
    if (offset < recordsEnd || offset > cmap.length - 2) return null;
    offsets.add(cmap.offset + offset);
  }
  const ordered = [...offsets].sort((a,b) => a-b);
  const fixes: { pos: number; searchRange: number; entrySelector: number; rangeShift: number }[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const pos = ordered[i];
    if (src.getUint16(pos) !== 4) continue;
    const next = ordered[i + 1] ?? end;
    if (pos + 14 > next) return null;
    const length = src.getUint16(pos + 2);
    const segCountX2 = src.getUint16(pos + 6);
    if (!segCountX2 || segCountX2 % 2 || length < 16 + 4 * segCountX2 || length % 2 || pos + length > next) return null;
    // End-of-segments marker and reserved pad; leave all mapping arrays intact.
    if (src.getUint16(pos + 14 + segCountX2 - 2) !== 0xffff || src.getUint16(pos + 14 + segCountX2) !== 0) return null;
    const entrySelector = Math.floor(Math.log2(segCountX2 / 2));
    const searchRange = 2 ** (entrySelector + 1);
    const rangeShift = segCountX2 - searchRange;
    if (src.getUint16(pos + 8) !== searchRange || src.getUint16(pos + 10) !== entrySelector || src.getUint16(pos + 12) !== rangeShift) {
      fixes.push({ pos, searchRange, entrySelector, rangeShift });
    }
  }
  if (!fixes.length) return null;
  const repaired = original.slice(0);
  const dst = new DataView(repaired);
  for (const fix of fixes) {
    dst.setUint16(fix.pos + 8, fix.searchRange);
    dst.setUint16(fix.pos + 10, fix.entrySelector);
    dst.setUint16(fix.pos + 12, fix.rangeShift);
  }
  // Recompute the modified table checksum and the SFNT checksum adjustment.
  dst.setUint32(cmap.record + 4, checksum(dst, cmap.offset, cmap.length));
  dst.setUint32(head.offset + 8, 0);
  dst.setUint32(head.record + 4, checksum(dst, head.offset, head.length));
  dst.setUint32(head.offset + 8, (0xb1b0afba - checksum(dst, 0, dst.byteLength)) >>> 0);
  return repaired;
}

export async function loadPreviewFont(family: string, bytes: ArrayBuffer, signal: AbortSignal): Promise<FontFace> {
  try {
    return await new FontFace(family, bytes).load();
  } catch (error) {
    if (signal.aborted) throw error;
    const repaired = repairLegacyFontPreview(bytes);
    if (!repaired) throw error;
    // Never disable the browser sanitizer or install a font on the system.
    return await new FontFace(family, repaired).load();
  }
}
