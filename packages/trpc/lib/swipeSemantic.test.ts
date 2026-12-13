import { describe, expect, it } from "vitest";
import { rankLocal, semanticProfile, validateVector } from "./swipeSemantic";
import { reciprocalRankFusion } from "./searchRanking";
const vec = (a:number,b:number) => validateVector([a,b,...Array(382).fill(0)]);
describe("local creative image search", () => {
  it("prioritizes insight and leaves OCR to keyword search", () => {
    expect(semanticProfile({description:"A poster",keywords:["satire"],creative_insight:"Visual irony",visible_text:"OCR boilerplate"})).toBe("Visual irony\nsatire\nA poster");
    expect(semanticProfile({description:42})).toBeNull();
  });
  it("rejects malformed and unnormalized embeddings", () => {
    expect(()=>validateVector([1])).toThrow();
    expect(()=>validateVector(Array(384).fill(1))).toThrow();
    expect(()=>validateVector([Infinity,...Array(383).fill(0)])).toThrow();
  });
  it("ranks cosine similarity, drops unrelated hits, uses a deterministic tie break", () => {
    const q=vec(1,0);
    const rows=[{id:"b",vector:vec(1,0)},{id:"a",vector:vec(1,0)},{id:"c",vector:vec(0,1)},{id:"d",vector:vec(.6,.8)}];
    expect(rankLocal(q,rows,10).map(x=>x.id)).toEqual(["a","b","d"]);
    expect(rankLocal(q,rows,1).map(x=>x.id)).toEqual(["a"]);
  });
  it("hybrid fusion promotes overlapping hits", () => {
    expect(reciprocalRankFusion([[{id:"a"},{id:"b"}],[{id:"c"},{id:"b"}]]).map(x=>x.id)[0]).toBe("b");
  });
});
