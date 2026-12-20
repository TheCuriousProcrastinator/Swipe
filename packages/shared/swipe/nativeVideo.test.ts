import { describe, expect, it } from "vitest";
import { captureAssetType, isNativeVideoFile } from "./fontTypes";
import { SUPPORTED_BOOKMARK_ASSET_TYPES } from "../assetdb";
import { parseSearchQuery } from "../searchQueryParser";

describe("native video capture", () => {
  it.each(["video/mp4", "video/quicktime"])("accepts %s", mime => {
    expect(captureAssetType(mime)).toBe("video");
    expect(SUPPORTED_BOOKMARK_ASSET_TYPES.has(mime)).toBe(true);
  });
  it("recognizes empty browser MIME by extension", () => {
    expect(isNativeVideoFile({name:"clip.MOV",type:""})).toBe(true);
    expect(isNativeVideoFile({name:"clip.pdf",type:""})).toBe(false);
  });
  it("supports video filters", () => {
    expect(parseSearchQuery("is:video").matcher).toEqual({type:"video",inverse:false});
    expect(parseSearchQuery("-is:video").matcher).toEqual({type:"video",inverse:true});
  });
});
