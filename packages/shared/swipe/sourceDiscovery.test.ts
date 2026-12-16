import { describe, expect, it } from "vitest";
import { parseSourceEvidence, sourceUrl, sourceMonth } from "./sourceDiscovery";
describe("source evidence",()=>{
 it("ranks exact matches ahead of partial matches and deduplicates",()=>{
  const result=parseSourceEvidence({responses:[{webDetection:{bestGuessLabels:[{label:"Hokusai"}],pagesWithMatchingImages:[{url:"https://repost.example.com/a",partialMatchingImages:[{}]},{url:"https://museum.example.com/work",pageTitle:"Collection",fullMatchingImages:[{},{}]},{url:"https://museum.example.com/work",fullMatchingImages:[{}]}]}}]});
  expect(result.labels).toEqual(["Hokusai"]);expect(result.candidates.map(x=>x.url)).toEqual(["https://museum.example.com/work","https://repost.example.com/a"]);expect(result.candidates[0].full).toBe(2);
 });
 it("rejects unsafe link schemes and local literal addresses",()=>{
  for(const url of ["javascript:alert(1)","file:///etc/passwd","https://user@example.com","http://127.0.0.1","http://ninja.local","https://example.com:444","http://[::1]"]) expect(sourceUrl(url)).toBeNull();
 });
 it("does not interpret an API error as empty success",()=>{expect(()=>parseSourceEvidence({responses:[{error:{code:7}}]})).toThrow();expect(()=>parseSourceEvidence({responses:[]})).toThrow();});
 it("accepts an empty web detection result",()=>{expect(parseSourceEvidence({responses:[{webDetection:{}}]}).candidates).toEqual([]);});
 it("uses UTC months",()=>expect(sourceMonth(new Date("2026-12-31T23:59:59Z"))).toBe("2026-12"));
});
