import { describe, expect, it } from "vitest";
import { instagramAutomaticTitle, instagramDisplayTitle } from "./instagramTitle";
const url = "https://www.instagram.com/reels/Ab_c-123/?igsh=x";
const link = {url, title:'(5) Jane on Instagram: "Original caption"', description:'42 likes, 2 comments - jane on December 16, 2026: "Actual caption"'};
const archive = {url:"https://www.instagram.com/reel/Ab_c-123/", status:"archived", creator:"jane", caption:"Saved\n\ncaption"};
describe("Instagram automatic titles", () => {
  it("uses the matching archived caption and preserves manual titles", () => {
    const automatic = instagramAutomaticTitle(link,archive)!;
    expect(automatic).toBe("Saved caption");
    expect(instagramDisplayTitle(automatic,link.title,link.title)).toBe(automatic);
    expect(instagramDisplayTitle(automatic,link.title.replace("(5)","(9)"),link.title)).toBe(automatic);
    expect(instagramDisplayTitle(automatic,"My inspiration",link.title)).toBe("My inspiration");
  });
  it("uses recognizable public caption metadata without an archive", () => {
    expect(instagramAutomaticTitle(link)).toBe("Actual caption");
    expect(instagramAutomaticTitle({...link,description:null})).toBe("Original caption");
    expect(instagramAutomaticTitle(link,{...archive,url:"https://instagram.com/p/other123/"})).toBe("Actual caption");
    expect(instagramAutomaticTitle(link,{...archive,status:"unavailable"})).toBe("Actual caption");
  });
  it("uses a known username or generic type when no caption is available", () => {
    expect(instagramAutomaticTitle({url},{...archive,caption:null})).toBe("Instagram reel by @jane");
    expect(instagramAutomaticTitle({url,title:"Instagram"})).toBe("Instagram reel");
    expect(instagramAutomaticTitle({...link,url:"https://example.com"},archive)).toBeNull();
    expect(instagramAutomaticTitle({url},{...archive,caption:"🙂".repeat(121)})).toBe("🙂".repeat(120)+"…");
  });
});
