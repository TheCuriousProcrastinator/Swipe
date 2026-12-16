import { brotliDecompressSync, inflateSync } from "node:zlib";
import { MAX_FONT_BYTES } from "./fontTypes";

const MAX_DECODED = 64 * 1024 * 1024;
const MAX_NAME_TABLE = 1024 * 1024;
const TAGS = ("cmap|head|hhea|hmtx|maxp|name|OS/2|post|cvt |fpgm|glyf|loca|prep|CFF |VORG|EBDT|EBLC|gasp|hdmx|kern|LTSH|PCLT|VDMX|vhea|vmtx|BASE|GDEF|GPOS|GSUB|EBSC|JSTF|MATH|CBDT|CBLC|COLR|CPAL|SVG |sbix|acnt|avar|bdat|bloc|bsln|cvar|fdsc|feat|fmtx|fvar|gvar|hsty|just|lcar|mort|morx|opbd|prop|trak|Zapf|Silf|Glat|Gloc|Feat|Sill").split("|");
const invalid = () => new Error("Invalid or unsupported font file");
function check(ok: unknown): asserts ok { if (!ok) throw invalid(); }
function slice(data: Buffer, start: number, length: number) {
  check(Number.isSafeInteger(start) && Number.isSafeInteger(length) && start >= 0 && length >= 0 && start + length <= data.length);
  return data.subarray(start, start + length);
}
function u16(data: Buffer, at: number) { return slice(data, at, 2).readUInt16BE(0); }
function u32(data: Buffer, at: number) { return slice(data, at, 4).readUInt32BE(0); }
function tag(data: Buffer, at: number) { return slice(data, at, 4).toString("latin1"); }
function sfnt(data: Buffer, flavorOffset = 0) {
  const flavor = u32(data, flavorOffset);
  check(flavor === 0x00010000 || flavor === 0x4f54544f || flavor === 0x74727565);
}
function target(tag: string) { return tag === "name" || tag === "OS/2"; }
function fontTables(data: Buffer) {
  check(data.length >= 12 && data.length <= MAX_FONT_BYTES);
  const format = tag(data, 0);
  const tables = new Map<string, Buffer>();
  const seen = new Set<string>();
  function remember(name: string) { check(!seen.has(name)); seen.add(name); }
  if (format === "wOFF") {
    check(data.length >= 44 && u32(data, 8) === data.length && u32(data, 16) <= MAX_DECODED);
    sfnt(data, 4);
    const count = u16(data, 12);
    check(count > 0 && count <= 256 && 44 + 20 * count <= data.length);
    for (let i = 0; i < count; i++) {
      const at = 44 + 20 * i, name = tag(data, at), offset = u32(data, at + 4), compressed = u32(data, at + 8), size = u32(data, at + 12);
      remember(name); check(compressed <= size && offset >= 44 + 20 * count && size <= MAX_DECODED);
      const bytes = slice(data, offset, compressed);
      if (target(name)) {
        check(size <= MAX_NAME_TABLE);
        const decoded = compressed === size ? bytes : inflateSync(bytes, { maxOutputLength: MAX_NAME_TABLE });
        check(decoded.length === size); tables.set(name, decoded);
      }
    }
  } else if (format === "wOF2") {
    check(data.length >= 48 && u32(data, 8) === data.length && u32(data, 16) <= MAX_DECODED);
    sfnt(data, 4);
    const count = u16(data, 12);
    check(count > 0 && count <= 256);
    let cursor = 48, total = 0;
    const next = () => { check(cursor < data.length); return data[cursor++]; };
    const base128 = () => {
      let value = 0;
      for (let i = 0; i < 5; i++) {
        const b = next(); check(!(i === 0 && b === 0x80));
        value = value * 128 + (b & 127); check(value <= MAX_DECODED);
        if (!(b & 128)) return value;
      }
      throw invalid();
    };
    const ranges: { name: string; offset: number; size: number }[] = [];
    for (let i = 0; i < count; i++) {
      const flags = next(), index = flags & 63, version = flags >>> 6;
      const name = index === 63 ? tag(data, cursor) : TAGS[index];
      if (index === 63) cursor += 4;
      remember(name);
      const origSize = base128();
      const glyph = name === "glyf" || name === "loca";
      const transformed = glyph ? version !== 3 : version !== 0;
      check(glyph ? version === 0 || version === 3 : version === 0 || (name === "hmtx" && version === 1));
      const size = transformed ? base128() : origSize;
      if (target(name)) { check(size <= MAX_NAME_TABLE); ranges.push({name, offset: total, size}); }
      total += size; check(total <= MAX_DECODED);
    }
    const bytes = slice(data, cursor, u32(data, 20));
    check(total > 0 && bytes.length > 0);
    const decoded = brotliDecompressSync(bytes, { maxOutputLength: MAX_DECODED });
    check(decoded.length === total);
    for (const {name, offset, size} of ranges) tables.set(name, slice(decoded, offset, size));
  } else {
    sfnt(data);
    const count = u16(data, 4);
    check(count > 0 && count <= 256 && 12 + count * 16 <= data.length);
    for (let i = 0; i < count; i++) {
      const at = 12 + i * 16, name = tag(data, at), offset = u32(data, at + 8), size = u32(data, at + 12);
      remember(name); check(size === 0 || offset >= 12 + 16 * count);
      const bytes = slice(data, offset, size);
      if (target(name)) { check(size <= MAX_NAME_TABLE); tables.set(name, bytes); }
    }
  }
  check(seen.has("head") && seen.has("cmap") && seen.has("maxp") && (seen.has("glyf") || seen.has("CFF ") || seen.has("CFF2")));
  return tables;
}

export function readFontMetadata(data: Buffer) {
  const tables = fontTables(data);
  const names = new Map<number, { value: string; score: number }>();
  const nameTable = tables.get("name");
  check(nameTable && nameTable.length >= 6);
  const format = u16(nameTable, 0), count = u16(nameTable, 2), start = u16(nameTable, 4);
  check((format === 0 || format === 1) && count <= 8192 && start >= 6 + count * 12 && start <= nameTable.length);
  const wanted = new Set([0, 1, 2, 4, 8, 9, 13, 14, 16, 17]);
  for (let i = 0; i < count; i++) {
    const at = 6 + i * 12, platform = u16(nameTable, at), encoding = u16(nameTable, at + 2), lang = u16(nameTable, at + 4), id = u16(nameTable, at + 6);
    if (!wanted.has(id)) continue;
    const bytes = slice(nameTable, start + u16(nameTable, at + 10), u16(nameTable, at + 8));
    const unicode = platform === 0 || (platform === 3 && [0, 1, 10].includes(encoding));
    if (!unicode && !(platform === 1 && encoding === 0)) continue;
    if (unicode && bytes.length % 2) continue;
    const value = new TextDecoder(unicode ? "utf-16be" : "macintosh").decode(bytes).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim().slice(0,id === 13 ? 3000 : 512);
    const score = platform === 3 && lang === 0x409 ? 4 : platform === 0 ? 3 : platform === 3 ? 2 : lang === 0 ? 1 : 0;
    if (value && (!names.has(id) || names.get(id)!.score < score)) names.set(id, {value, score});
  }
  const name = (id: number) => names.get(id)?.value;
  const family = name(16) || name(1), style = name(17) || name(2);
  const fullName = name(4) || [family, style].filter(Boolean).join(" ");
  const os2 = tables.get("OS/2");
  const weight = os2 && os2.length >= 6 ? u16(os2, 4) : undefined;
  const fields = [["Family",family],["Style",style],["Weight",weight && weight <= 1000 ? String(weight) : undefined],["Designer",name(9)],["Manufacturer",name(8)],["Copyright",name(0)],["Embedded license",name(13)],["License URL",name(14)]];
  return { title: fullName.slice(0, 1000), text: fields.filter(([,value]) => !!value).map(([key,value]) => `${key}: ${value}`).join("\n") };
}
