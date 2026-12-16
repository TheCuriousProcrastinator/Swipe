import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@karakeep/db";
import { assets, AssetTypes, bookmarkLinks, bookmarks, swipeSocialArchives, users } from "@karakeep/db/schema";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { eq } from "drizzle-orm";
import { GET } from "./route";
const { session } = vi.hoisted(()=>({session:vi.fn()}));
vi.mock("@/server/auth",()=>({getServerAuthSession:session}));
vi.mock("@karakeep/db",async()=>{const {getInMemoryDB}=await import("@karakeep/db/drizzle");return {db:getInMemoryDB(true)};});
vi.mock("@karakeep/shared-server",()=>({getSocialConfig:()=>({owner:"owner",enabledAfter:1,token:"not-for-client"})}));
const request=()=>GET(new Request("https://swipe.example/api/swipe-social/post"),{params:Promise.resolve({bookmarkId:"post"})});
beforeEach(()=>{
  db.delete(swipeSocialArchives).run();db.delete(assets).run();db.delete(bookmarkLinks).run();db.delete(bookmarks).run();db.delete(users).run();
  db.insert(users).values([{id:"owner",name:"Owner",email:"owner@example.test"},{id:"other",name:"Other",email:"other@example.test"}]).run();
  db.insert(bookmarks).values({id:"post",type:BookmarkTypes.LINK,userId:"owner",source:"web"}).run();db.insert(bookmarkLinks).values({id:"post",url:"https://www.instagram.com/p/abc123/"}).run();
  session.mockResolvedValue({user:{id:"owner"}});
});
describe("social archive endpoint",()=>{
  it("requires a session and actual bookmark ownership",async()=>{session.mockResolvedValue(null);expect((await request()).status).toBe(401);session.mockResolvedValue({user:{id:"other"}});expect((await request()).status).toBe(404);});
  it("returns status without sending credentials",async()=>{const res=await request();expect(res.status).toBe(200);expect(res.headers.get("Cache-Control")).toBe("private, no-store");const data=await res.json();expect(data.status).toBe("pending");expect(JSON.stringify(data)).not.toContain("not-for-client");});
  it("distinguishes missing web provenance from older bookmarks",async()=>{
    db.update(bookmarks).set({source:null}).where(eq(bookmarks.id,"post")).run();
    expect(await (await request()).json()).toMatchObject({status:"not-web-capture"});
    db.update(bookmarks).set({source:"extension"}).where(eq(bookmarks.id,"post")).run();
    expect(await (await request()).json()).toMatchObject({status:"not-web-capture"});
    db.update(bookmarks).set({source:"web",dbCreatedAt:new Date(0)}).where(eq(bookmarks.id,"post")).run();
    expect(await (await request()).json()).toMatchObject({status:"not-queued"});
  });
  it("returns local assets only and recognizes removed files as partial",async()=>{
    db.insert(assets).values({id:"asset",assetType:AssetTypes.USER_UPLOADED,size:100,contentType:"image/jpeg",userId:"owner",bookmarkId:"post"}).run();
    db.insert(swipeSocialArchives).values({bookmarkId:"post",url:"https://www.instagram.com/p/abc123/",status:"archived",updatedAt:new Date(),media:[{assetId:"asset",mime:"image/jpeg",width:10,height:10,audio:false,bytes:100}]}).run();
    expect(await (await request()).json()).toMatchObject({status:"archived",media:[{assetId:"asset"}]});
    db.delete(assets).where(eq(assets.id,"asset")).run();
    expect(await (await request()).json()).toMatchObject({status:"partial",media:[]});
  });
});
