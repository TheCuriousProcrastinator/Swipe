import {describe,it,expect} from "vitest";
import {storedMediaUrl,planMedia,settledMicros,mediaSignature} from "./apifyArchive";
const base="https://api.apify.com/v2/key-value-stores/store123/records/";
const post="https://www.instagram.com/p/Abcd123/";
const row={shortCode:"Abcd123",type:"carousel",slidesCount:3,slides:[{storedUrl:base+"1.jpg?signature=secret"},{storedUrl:base+"2.mp4"},{storedUrl:base+"3.jpg"}],ownerUsername:"creator",caption:"caption",takenAt:1797300000};
describe("Apify media adapter (offline)",()=>{
  it("reconstructs authenticated storage paths and strips signed queries",()=>{
    expect(storedMediaUrl(base+"1.jpg?signature=secret","store123")).toBe(base+"1.jpg");
    for(const u of ["https://evil.example/a.jpg",base+"%2Fetc%2Fpasswd",base+"%2e%2e",base+"x.jpg#fragment","https://user@api.apify.com/v2/key-value-stores/store123/records/x.jpg"])expect(()=>storedMediaUrl(u,"store123")).toThrow();
    expect(()=>storedMediaUrl(base+"1.jpg","anotherStore")).toThrow();
  });
  it("preserves mixed slide order and metadata, rejects incomplete or ambiguous results",()=>{
    expect(planMedia([row],post,"store123")).toMatchObject({urls:[base+"1.jpg",base+"2.mp4",base+"3.jpg"],creator:"creator",caption:"caption",publishedAt:"1797300000"});
    expect(()=>planMedia([row,row],post,"store123")).toThrow();
    expect(()=>planMedia([{...row,slidesCount:4}],post,"store123")).toThrow();
    expect(()=>planMedia([{...row,slides:[row.slides[0],row.slides[0],row.slides[2]]}],post,"store123")).toThrow();
    expect(()=>planMedia([{...row,error:"blocked"}],post,"store123")).toThrow();
  });
  it("recognizes only supported file signatures",()=>{
    expect(mediaSignature(new Uint8Array([255,216,255])).mime).toBe("image/jpeg");
    expect(mediaSignature(Buffer.from("0000ftypisom")).mime).toBe("video/mp4");
    expect(()=>mediaSignature(Buffer.from("<html>blocked</html>"))).toThrow();
  });
  it("retains full reservation until all billing events and reported cost agree",()=>{
    const media=[{mime:"video/mp4" as const}];
    const run={status:"SUCCEEDED",usageTotalUsd:0.00565,chargedEventCounts:{"apify-actor-start":1,"download-post":1,"saved-video":1,"saved-image":0}};
    expect(settledMicros(run,media)).toBe(5650);
    expect(settledMicros({...run,accountedChargedEventCounts:{"apify-actor-start":1}},media)).toBeNull();
    expect(settledMicros({...run,chargedEventCounts:{"apify-actor-start":1,"download-post":1,"saved-video":1}},media)).toBe(5650);
    expect(settledMicros({...run,usageTotalUsd:0.0005},media)).toBeNull();
    expect(settledMicros({...run,chargedEventCounts:{...run.chargedEventCounts,"saved-video":0}},media)).toBeNull();
    expect(settledMicros({...run,usageTotalUsd:0.2},media)).toBe(200000);
  });
});
