import {describe,it,expect} from "vitest";
import {getInMemoryDB} from "@karakeep/db/drizzle";
import {bookmarks,bookmarkLinks,users,swipeSocialArchives,swipeSocialCharges} from "@karakeep/db/schema";
import {eq} from "drizzle-orm";
import {BookmarkTypes} from "@karakeep/shared/types/bookmarks";
import {claimSocialArchive,reconcileSocialCharges} from "./socialArchiveWorker";
const now=new Date("2026-12-15T12:00:00Z");
const config={owner:"owner",enabledAfter:Math.floor(now.getTime()/1000)-3600};
function setup(){const db=getInMemoryDB(true);db.insert(users).values([{id:"owner",name:"Owner",email:"owner@example.test"},{id:"other",name:"Other",email:"other@example.test"}]).run();
for(const [id,owner,source,createdAt] of [["old","owner","web",new Date(now.getTime()-7200000)],["other","other","web",now],["extension","owner","extension",now],["anonymous","owner",null,now],["first","owner","web",now],["second","owner","web",now]] as const){db.insert(bookmarks).values({id,userId:owner,type:BookmarkTypes.LINK,source,dbCreatedAt:createdAt,createdAt}).run();db.insert(bookmarkLinks).values({id,url:`https://www.instagram.com/p/${id}abc123/?tracking=1`}).run();}return db;}
describe("durable archive claims",()=>{
 it("limits claims to new web captures for the opted-in owner and prevents concurrent charges even after deletion",()=>{
   const db=setup();const a=claimSocialArchive(db,config,now);expect(a?.bookmarkId).toBe("first");expect(a?.url).toBe("https://www.instagram.com/p/firstabc123/");
   expect(claimSocialArchive(db,config,now)).toBeNull();
   db.delete(bookmarks).where(eq(bookmarks.id,"first")).run();
   expect(db.select().from(swipeSocialCharges).all()).toHaveLength(1);
   expect(claimSocialArchive(db,config,now)).toBeNull();
   const b=claimSocialArchive(db,config,new Date(now.getTime()+31*60000));expect(b?.bookmarkId).toBe("second");
   expect(db.select().from(swipeSocialCharges).all()).toHaveLength(2);
 });
 it("claims explicitly queued older extension bookmarks once",()=>{
   const db=setup();db.insert(swipeSocialArchives).values({bookmarkId:"old",url:"https://www.instagram.com/p/oldabc123/",status:"pending",updatedAt:now}).run();
   expect(claimSocialArchive(db,config,now)?.bookmarkId).toBe("old");
   expect(claimSocialArchive(db,config,now)).toBeNull();
   expect(db.select().from(swipeSocialCharges).all()).toHaveLength(1);
 });
 it("retains uncertain reservations and does not requeue interrupted bookmarks",()=>{
   const db=setup();claimSocialArchive(db,config,now);const b=claimSocialArchive(db,config,new Date(now.getTime()+31*60000));expect(b?.bookmarkId).toBe("second");
   expect(db.select().from(swipeSocialArchives).where(eq(swipeSocialArchives.bookmarkId,"first")).get()?.status).toBe("uncertain");
   expect(db.select().from(swipeSocialCharges).all()[0]?.settledMicros).toBeNull();
 });
 it("releases unused reservations only after complete billing counters arrive",async()=>{
   const db=setup();const claim=claimSocialArchive(db,config,now)!;
   const later=new Date(now.getTime()+3*60000);
   db.update(swipeSocialArchives).set({status:"archived",media:[{assetId:"video",mime:"video/mp4",bytes:100,width:100,height:100,audio:true}]}).where(eq(swipeSocialArchives.bookmarkId,claim.bookmarkId)).run();
   db.update(swipeSocialCharges).set({runId:"run123",finishedAt:now}).where(eq(swipeSocialCharges.id,claim.requestId)).run();
   const full={...config,token:"test-token"};const signal=new AbortController().signal;
   const counts={"apify-actor-start":1,"download-post":1,"saved-video":1};
   await reconcileSocialCharges(db,full,signal,later,async()=>({status:"SUCCEEDED",usageTotalUsd:0.0005,chargedEventCounts:counts}));
   expect(db.select().from(swipeSocialCharges).get()?.settledMicros).toBeNull();
   await reconcileSocialCharges(db,full,signal,new Date(later.getTime()+6*60000),async()=>({status:"SUCCEEDED",usageTotalUsd:0.00565,chargedEventCounts:counts}));
   expect(db.select().from(swipeSocialCharges).get()?.settledMicros).toBe(5650);
 });
 it("claims a new plural reel URL using the singular canonical URL",()=>{
   const db=setup();
   db.update(bookmarkLinks).set({url:"https://www.instagram.com/reels/DdBb8aFMHv7/?igsh=tracking"}).where(eq(bookmarkLinks.id,"first")).run();
   const claim=claimSocialArchive(db,config,now);
   expect(claim?.bookmarkId).toBe("first");
   expect(claim?.url).toBe("https://www.instagram.com/reel/DdBb8aFMHv7/");
   expect(db.select().from(swipeSocialCharges).all()).toHaveLength(1);
 });
 it("claims an explicitly queued old plural reel exactly once",()=>{
   const db=setup();
   db.update(bookmarkLinks).set({url:"https://www.instagram.com/reels/DdBb8aFMHv7/"}).where(eq(bookmarkLinks.id,"old")).run();
   db.insert(swipeSocialArchives).values({bookmarkId:"old",url:"https://www.instagram.com/reel/DdBb8aFMHv7/",status:"pending",updatedAt:now}).run();
   expect(claimSocialArchive(db,config,now)?.url).toBe("https://www.instagram.com/reel/DdBb8aFMHv7/");
   expect(claimSocialArchive(db,config,now)).toBeNull();
   expect(db.select().from(swipeSocialCharges).all()).toHaveLength(1);
 });
 it("blocks dispatch at the monthly cap and near a month boundary",()=>{
   const db=setup();db.insert(swipeSocialCharges).values({id:"previous",month:"2026-12",reservedMicros:4000000,claimedAt:now,finishedAt:now}).run();
   expect(claimSocialArchive(db,config,now)).toBeNull();expect(claimSocialArchive(setup(),config,new Date("2026-12-31T23:45:00Z"))).toBeNull();
 });
});
