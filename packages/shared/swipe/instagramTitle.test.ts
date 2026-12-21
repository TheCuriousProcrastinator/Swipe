import { describe, expect, it } from "vitest";
import { instagramAutomaticTitle, instagramDisplayTitle } from "./instagramTitle";
const url = "https://www.instagram.com/reels/Ab_c-123/?igsh=x";
const link = {url, title:'(5) Jane on Instagram: "Original caption"', description:'42 likes, 2 comments - jane on December 16, 2026: "Actual caption"'};
const archive = {url:"https://www.instagram.com/reel/Ab_c-123/", status:"archived", creator:"jane", caption:"Saved caption"};
describe("Instagram automatic titles", () => {
  it("uses creator instead of caption and preserves distinct custom titles", () => {
    const automatic = instagramAutomaticTitle(link,archive)!;
    expect(automatic).toBe("Reel by @jane");
    expect(instagramDisplayTitle(automatic,link.title,link.title)).toBe(automatic);
    expect(instagramDisplayTitle(automatic,"My inspiration",link.title)).toBe("My inspiration");
  });
  it("uses public metadata without an archive", () => {
    expect(instagramAutomaticTitle(link)).toBe("Reel by @jane");
    expect(instagramAutomaticTitle({...link,description:null})).toBe("Reel by @Jane");
    expect(instagramAutomaticTitle(link,{...archive,url:"https://instagram.com/p/other123/"})).toBe("Reel by @jane");
  });
  it("uses a generic type only when creator is unknown", () => {
    expect(instagramAutomaticTitle({url,title:"Instagram"})).toBe("Reel");
    expect(instagramAutomaticTitle({...link,url:"https://example.com"},archive)).toBeNull();
  });
});
