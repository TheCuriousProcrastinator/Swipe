import {beforeEach,describe,expect,it,vi} from "vitest";
import {db} from "@karakeep/db";
import {bookmarks,bookmarkLinks,users,swipeSocialArchives,swipeSocialCharges} from "@karakeep/db/schema";
import {BookmarkTypes} from "@karakeep/shared/types/bookmarks";
import {POST} from "./route";
const session=vi.hoisted(()=>vi.fn());
vi.mock("@/server/auth",()=>({getServerAuthSession:session}));
vi.mock("@karakeep/db",async()=>{const {getInMemoryDB}=await import("@karakeep/db/drizzle");return {db:getInMemoryDB(true)};});
vi.mock("@karakeep/shared-server",()=>({getSocialConfig:()=>({owner:"owner",enabledAfter:1,token:"not-for-client"})}));
const req=(ids:string[],header=true)=>POST(new Request("https://swipe.example/api/swipe-social/queue",{method:"POST",headers:header?{"x-swipe-archive":"1","sec-fetch-site":"same-origin"}:{},body:JSON.stringify({bookmarkIds:ids})}));
beforeEach(()=>{
 db.delete(swipeSocialArchives).run();db.delete(swipeSocialCharges).run();db.delete(bookmarkLinks).run();db.delete(bookmarks).run();db.delete(users).run();
 db.insert(users).values([{id:"owner",name:"Owner",email:"owner@example.test"},{id:"other",name:"Other",email:"other@example.test"}]).run();
 for(const [id,userId,archived,url] of [["old","owner",false,"https://www.instagram.com/reels/DdBb8aFMHv7/"],["other","other",false,"https://www.instagram.com/p/xyz123/"],["hidden","owner",true,"https://www.instagram.com/p/hidden123/"],["site","owner",false,"https://example.com/"]] as const){db.insert(bookmarks).values({id,userId,archived,type:BookmarkTypes.LINK,source:"extension",dbCreatedAt:new Date(0),note:"keep"}).run();db.insert(bookmarkLinks).values({id,url}).run();}
 session.mockResolvedValue({user:{id:"owner"}});
});
describe("explicit archive queue",()=>{
 it("only queues owned eligible posts once and preserves bookmarks",async()=>{expect(await (await req(["old","old","other","hidden","site"])).json()).toEqual({queued:1,skipped:3,budgetLimit:false});expect(db.select().from(swipeSocialArchives).all()).toMatchObject([{bookmarkId:"old",status:"pending",url:"https://www.instagram.com/reel/DdBb8aFMHv7/"}]);expect(await (await req(["old"])).json()).toMatchObject({queued:0,skipped:1});expect(db.select().from(swipeSocialCharges).all()).toHaveLength(0);expect(db.select().from(bookmarks).all().find(b=>b.id==="old")?.note).toBe("keep");});
 it("rejects cross-origin or unauthorized writes",async()=>{expect((await req(["old"],false)).status).toBe(403);session.mockResolvedValue({user:{id:"other"}});expect((await req(["old"])).status).toBe(403);session.mockResolvedValue(null);expect((await req(["old"])).status).toBe(401);});
 it("rejects new queue requests at the cap",async()=>{const now=new Date();db.insert(swipeSocialCharges).values({id:"cap",month:now.toISOString().slice(0,7),reservedMicros:4000000,claimedAt:now}).run();expect(await (await req(["old"])).json()).toEqual({queued:0,skipped:1,budgetLimit:true});});
});
