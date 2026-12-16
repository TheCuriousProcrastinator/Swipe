import { describe, expect, it } from "vitest";
import { brotliCompressSync, deflateSync } from "node:zlib";
import { readFontMetadata } from "./fontMetadata.server";
import { captureAssetType, fontMime, isFontFile, MAX_FONT_BYTES } from "./fontTypes";

function tables() {
  const value = Buffer.from("Sample Family", "utf16le").swap16();
  const name = Buffer.alloc(18 + value.length);
  name.writeUInt16BE(1,2); name.writeUInt16BE(18,4);
  name.writeUInt16BE(3,6); name.writeUInt16BE(1,8); name.writeUInt16BE(0x409,10);
  name.writeUInt16BE(1,12); name.writeUInt16BE(value.length,14); value.copy(name,18);
  const weight=Buffer.alloc(6); weight.writeUInt16BE(700,4);
  return [["name",name],["OS/2",weight],["head",Buffer.alloc(54)],["cmap",Buffer.alloc(8)],["maxp",Buffer.alloc(6)],["glyf",Buffer.alloc(12)]] as const;
}
function raw(otf=false) {
  const entries=tables().map(([name,data])=>[otf && name === "glyf" ? "CFF " : name,data] as const);
  const prefix=Buffer.alloc(12+16*entries.length); prefix.writeUInt32BE(otf?0x4f54544f:0x10000); prefix.writeUInt16BE(entries.length,4);
  let off=prefix.length;
  entries.forEach(([name,data],i)=>{const at=12+i*16;prefix.write(name,at);prefix.writeUInt32BE(off,at+8);prefix.writeUInt32BE(data.length,at+12);off+=data.length;});
  return Buffer.concat([prefix,...entries.map(([,data])=>data)]);
}
function woff() {
  const entries=tables(); const prefix=Buffer.alloc(44+20*entries.length);
  prefix.write("wOFF"); prefix.writeUInt32BE(0x10000,4);prefix.writeUInt16BE(entries.length,12);prefix.writeUInt32BE(raw().length,16);
  const blocks: Buffer[]=[]; let off=prefix.length;
  entries.forEach(([name,data],i)=>{const at=44+i*20;const packed=deflateSync(data);const bytes=packed.length<data.length?packed:data;prefix.write(name,at);prefix.writeUInt32BE(off,at+4);prefix.writeUInt32BE(bytes.length,at+8);prefix.writeUInt32BE(data.length,at+12);blocks.push(bytes);off+=bytes.length;});
  prefix.writeUInt32BE(off,8);return Buffer.concat([prefix,...blocks]);
}
function woff2() {
  const entries=tables();const prefix=Buffer.alloc(48);prefix.write("wOF2");prefix.writeUInt32BE(0x10000,4);prefix.writeUInt16BE(entries.length,12);prefix.writeUInt32BE(raw().length,16);
  const indices:Record<string,number>={name:5,"OS/2":6,head:1,cmap:0,maxp:4,glyf:10};
  const directory=Buffer.from(entries.flatMap(([name,data])=>[indices[name]|(name==="glyf"?192:0),data.length]));
  const bytes=brotliCompressSync(Buffer.concat(entries.map(([,data])=>data)));prefix.writeUInt32BE(bytes.length,20);prefix.writeUInt32BE(prefix.length+directory.length+bytes.length,8);
  return Buffer.concat([prefix,directory,bytes]);
}

describe("Font metadata",()=>{
  it.each([raw(),raw(true),woff(),woff2()])("reads family and weight from a supported container",bytes=>{
    expect(readFontMetadata(bytes)).toEqual({title:"Sample Family",text:"Family: Sample Family\nWeight: 700"});
  });
  it("rejects truncated, oversized, and bogus files",()=>{
    expect(()=>readFontMetadata(Buffer.from("wOF2"))).toThrow();
    expect(()=>readFontMetadata(Buffer.alloc(MAX_FONT_BYTES+1))).toThrow();
    expect(()=>readFontMetadata(Buffer.from("<script>alert(1)</script>"))).toThrow();
    const corrupt=raw();corrupt.writeUInt32BE(0xffffffff,20);expect(()=>readFontMetadata(corrupt)).toThrow();
  });
  it("uses canonical font MIME types and leaves image and PDF capture alone",()=>{
    expect(fontMime("woff2")).toBe("font/woff2");expect(isFontFile({name:"test.OTF",type:""})).toBe(true);
    expect(captureAssetType("font/ttf")).toBe("font");expect(captureAssetType("image/png")).toBe("image");expect(captureAssetType("application/pdf")).toBe("pdf");
  });
});
