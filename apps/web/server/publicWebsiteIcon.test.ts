import { describe, expect, it, vi } from "vitest";
import { publicIconDomain } from "@/components/dashboard/bookmarks/publicIconDomain";
import { fetchPublicIcon, isPublicIPv4 } from "./publicWebsiteIcon";

describe("public website icon fallback", () => {
  it("only sends an ordinary public domain, never private URL details", () => {
    expect(publicIconDomain("https://www.hims.com/")).toBe("hims.com");
    expect(publicIconDomain("https://www.forhers.com")).toBe("forhers.com");
    for (const u of ["https://example.com/private", "https://example.com/?secret=x", "https://user:pw@example.com/", "https://internal.example.com/", "https://example.local/", "https://127.0.0.1/", "https://example.com:8080/", "http://example.com/", "https://example.com/#private"]) expect(publicIconDomain(u)).toBeNull();
  });
  it("rejects private, loopback and reserved IPv4", () => {
    for (const ip of ["127.0.0.1","192.168.1.1","10.0.0.1","169.254.1.1","172.16.0.1","100.64.0.1","198.51.100.1","203.0.113.1"]) expect(isPublicIPv4(ip)).toBe(false);
    expect(isPublicIPv4("8.8.8.8")).toBe(true);
  });
  it("accepts a bounded PNG response and passes no user URL or credentials", async () => {
    const png = new Uint8Array(48);
    png.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
    new DataView(png.buffer).setUint32(16,128);
    new DataView(png.buffer).setUint32(20,128);
    const f = vi.fn(async () => new Response(png,{headers:{"content-type":"image/png","x-icon-fallback":"false"}}));
    expect(await fetchPublicIcon("hims.com",f)).toEqual(png);
    expect(f).toHaveBeenCalledWith("https://icon.horse/icon/hims.com/128?fallback=404",expect.objectContaining({redirect:"error",cache:"no-store"}));
  });
  it("rejects placeholders, non-PNG, oversized responses and fetch errors", async () => {
    for (const response of [new Response("not png",{headers:{"content-type":"image/png","x-icon-fallback":"true"}}),new Response("html",{headers:{"content-type":"text/html","x-icon-fallback":"false"}}),new Response(new Uint8Array(140000),{headers:{"content-type":"image/png","x-icon-fallback":"false"}}),new Response(null,{status:404})]) {
      expect(await fetchPublicIcon("hims.com",async () => response)).toBeNull();
    }
    expect(await fetchPublicIcon("hims.com",async () => { throw new Error("offline"); })).toBeNull();
    const f = vi.fn();
    expect(await fetchPublicIcon("internal.example.com",f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
