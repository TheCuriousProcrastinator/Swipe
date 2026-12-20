import { describe, expect, it } from "vitest";
import { isCoverImage, videoCoverInput } from "./videoCover";
describe("video cover input",()=>{
 it("rejects negative and nonfinite timestamps",()=>{for(const time of [-1,Infinity,NaN])expect(videoCoverInput.safeParse({bookmarkId:"b",expectedCoverId:null,choice:{kind:"frame",time}}).success).toBe(false);});
 it("accepts reset and frame",()=>{for(const choice of [{kind:"reset"},{kind:"frame",time:2}])expect(videoCoverInput.safeParse({bookmarkId:"b",expectedCoverId:null,choice}).success).toBe(true);});
 it("rejects non-image signatures",()=>{expect(isCoverImage(Buffer.from("not an image"))).toBe(false);expect(isCoverImage(Buffer.from([255,216,255]))).toBe(true);});
});
