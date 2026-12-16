import {describe,it,expect} from "vitest";
import {publicResearchQuery,parseNativeResult,researchExpired} from "./sourceResearch";
const good={status:"candidates",attribution:"unverified",candidates:[{url:"https://example.com/work?tracking=x",title:"Work"}],research_summary:"Candidate only"};
describe("native research evidence",()=>{
 it("accepts only bounded explicitly reviewed text",()=>{expect(publicResearchQuery("  a poster  ")).toBe("a poster");for(const v of [null," ","x".repeat(1001),"a\0b"])expect(publicResearchQuery(v)).toBeNull();});
 it("retains cited URLs, removes tracking, and never establishes attribution",()=>{expect(parseNativeResult(good)).toEqual({...good,candidates:[{url:"https://example.com/work",title:"Work"}]});expect(()=>parseNativeResult({...good,attribution:"verified"})).toThrow();expect(()=>parseNativeResult({...good,candidates:[{url:"file:///tmp/private",title:"x"}]})).toThrow();});
 it("rejects inconsistent results",()=>{expect(()=>parseNativeResult({...good,candidates:[]})).toThrow();expect(parseNativeResult({...good,status:"no_candidates",candidates:[]})).toMatchObject({status:"no_candidates"});});
 it("expires queued requests at the UTC boundary and interrupted running jobs",()=>{expect(researchExpired("queued",new Date("2026-12-31T23:59:00Z"),new Date("2027-01-01T00:00:00Z"))).toBe(true);expect(researchExpired("running",new Date(0),new Date(301000))).toBe(true);expect(researchExpired("success",new Date(0),new Date(99999999))).toBe(false);});
});
