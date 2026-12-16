import { describe, expect, it, vi, beforeEach } from "vitest";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { getInMemoryDB } from "@karakeep/db/drizzle";
import { assets, AssetTypes, bookmarks, bookmarkLinks, users } from "@karakeep/db/schema";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { normalizeTweet, type TweetData } from "@karakeep/shared/swipe/tweet";
import type { CrawlContext } from "./common";
const mocks = vi.hoisted(() => ({ database: null as unknown, save: vi.fn(async (_args: unknown) => {}), remove: vi.fn(async (_user: string, _id?: string) => {}), id: vi.fn(() => crypto.randomUUID()) }));
vi.mock("@karakeep/db", () => ({ get db() { return mocks.database; } }));
vi.mock("@karakeep/shared-server", async (original) => ({ ...(await original<object>()), saveAsset:mocks.save, silentDeleteAsset:mocks.remove, newAssetId:mocks.id }));
import { persistSwipeTweet, tweetMediaComplete, verifiedTweetMime } from "./swipeTweetCapture";
const id="2132258767282610265", url=`https://x.com/test/status/${id}`;
const avatar="https://pbs.twimg.com/profile_images/test.jpg", photo="https://pbs.twimg.com/media/test.jpg";
const jpeg = Buffer.from([255,216,255,224,0,16,74,70,73,70,0,1,255,217]);
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGOsnnaJARtgwio6aCUAfFIB8xQNcrQAAAAASUVORK5CYII=","base64");
const fresh = normalizeTweet({id_str:id,text:"Hello\n\nWorld",user:{name:"Test",screen_name:"test",profile_image_url_https:avatar},photos:[{url:photo}]},id)!;
const ctx={bookmarkId:"link",userId:"owner",url,abortSignal:new AbortController().signal,log:{info:vi.fn()}} as unknown as CrawlContext;
let database: ReturnType<typeof getInMemoryDB>;
beforeEach(() => {
  vi.clearAllMocks(); database=getInMemoryDB(true); mocks.database=database;
  database.insert(users).values({id:"owner",name:"Owner",email:"owner@example.test"}).run();
  database.insert(bookmarks).values({id:"link",userId:"owner",type:BookmarkTypes.LINK,title:"My custom title",note:"keep"}).run();
  database.insert(bookmarkLinks).values({id:"link",url,title:"Test on X",htmlContent:"old"}).run();
  database.insert(assets).values([
    {id:"old-banner",userId:"owner",bookmarkId:"link",assetType:AssetTypes.LINK_BANNER_IMAGE,size:5},
    {id:"old-shot",userId:"owner",bookmarkId:"link",assetType:AssetTypes.LINK_SCREENSHOT,size:5},
    {id:"manual",userId:"owner",bookmarkId:"link",assetType:AssetTypes.USER_UPLOADED,size:5},
    {id:"offline",userId:"owner",bookmarkId:"link",assetType:AssetTypes.LINK_FULL_PAGE_ARCHIVE,size:5},
  ]).run();
});
const fetchImage=async () => ({contentType:"image/png",body:Readable.from([png])});
describe("lean X capture", () => {
  it("accepts only matching raster or MP4 signatures", () => {
    expect(verifiedTweetMime(jpeg,"image/jpeg","image")).toBe("image/jpeg");
    expect(verifiedTweetMime(jpeg,"text/html","image")).toBeNull();
    expect(verifiedTweetMime(jpeg,"image/jpeg","video")).toBeNull();
    expect(verifiedTweetMime(Buffer.from("<svg>fake data</svg>"),"image/svg+xml","image")).toBeNull();
  });
  it("stores actual media, reuses it on refresh, and retires only redundant crawler assets", async () => {
    const fetchAsset=vi.fn(fetchImage);
    await persistSwipeTweet(ctx,{fetchAsset},fresh);
    const row=database.select().from(bookmarkLinks).get()!;
    expect(tweetMediaComplete(row.tweetData as TweetData)).toBe(true);
    expect(row.htmlContent).toBeNull();
    expect(row.tweetData?.text).toBe("Hello\n\nWorld");
    expect(database.select().from(bookmarks).get()).toMatchObject({title:"My custom title",note:"keep"});
    expect(database.select().from(assets).all().map(a=>a.id)).toEqual(expect.arrayContaining(["manual","offline"]));
    expect(database.select().from(assets).all()).toHaveLength(4);
    expect(mocks.remove.mock.calls).toEqual(expect.arrayContaining([["owner","old-banner"],["owner","old-shot"]]));
    await persistSwipeTweet(ctx,{fetchAsset},fresh);
    expect(fetchAsset).toHaveBeenCalledTimes(2);
    expect(database.select().from(assets).all()).toHaveLength(4);
  });
  it("keeps older previews if the media is incomplete", async () => {
    await persistSwipeTweet(ctx,{fetchAsset:async()=>{throw Error("CDN unavailable");}},fresh);
    expect(database.select().from(bookmarkLinks).get()?.tweetData?.text).toBe(fresh.text);
    expect(database.select().from(assets).all()).toHaveLength(4);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("does not attach media if the bookmark URL changes mid-capture", async () => {
    const fetchAsset = async () => { database.update(bookmarkLinks).set({url:"https://example.com"}).where(eq(bookmarkLinks.id,"link")).run(); return fetchImage(); };
    await expect(persistSwipeTweet(ctx,{fetchAsset},fresh)).rejects.toThrow("Tweet changed during capture");
    expect(database.select().from(bookmarkLinks).get()?.tweetData).toBeNull();
    expect(database.select().from(assets).all()).toHaveLength(4);
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
});
