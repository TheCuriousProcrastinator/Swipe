import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { observeAllowance } from "@karakeep/shared-server";
import { users, bookmarks, bookmarkAssets, swipeImageIntelligence, swipeImagePalettes, tagsOnBookmarks } from "@karakeep/db/schema";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import type { CustomTestContext } from "../testUtils";
import { defaultBeforeEach, getTestQueueMocks } from "../testUtils";

beforeEach<CustomTestContext>(defaultBeforeEach(true));
const input = { bookmarkId: "image-test", assetId: "asset-test" };
const result = { description: "A poster", keywords: ["poster", "dark humor"], creative_insight: "A joke", visible_text: "Hello" };
async function seed(ctx: CustomTestContext, complete = true) {
  const user = ctx.db.select().from(users).where(eq(users.email,"test1@test.com")).get()!;
  await ctx.db.insert(bookmarks).values({ id: input.bookmarkId, userId:user.id, type:BookmarkTypes.ASSET });
  await ctx.db.insert(bookmarkAssets).values({id:input.bookmarkId, assetId:input.assetId, assetType:"image"});
  if (complete) {
    await ctx.db.insert(swipeImageIntelligence).values({ ...input, model:"gpt-6.2-sol", promptVersion:1, status:"success", result, updatedAt:new Date(1000) });
    await ctx.db.insert(swipeImagePalettes).values({...input, algorithmVersion:1, colors:[{hex:"#123456",proportion:1}]});
  }
  return ctx.apiCallers[0].swipeIntelligence;
}
describe("Swipe intelligence details", () => {
  test<CustomTestContext>("allowance limits default, persist and remain owner scoped", async (ctx) => {
    const api=await seed(ctx,false);
    expect(await api.allowanceSettings()).toMatchObject({weeklyReserve:5,sessionReserve:10,checkedAt:null});
    await api.setAllowanceLimits({weeklyReserve:20,sessionReserve:15});
    expect(await api.allowanceSettings()).toMatchObject({weeklyReserve:20,sessionReserve:15});
    expect(await ctx.apiCallers[1].swipeIntelligence.allowanceSettings()).toMatchObject({weeklyReserve:5,sessionReserve:10});
    for (const limits of [{weeklyReserve:-1,sessionReserve:10},{weeklyReserve:5,sessionReserve:51},{weeklyReserve:1.5,sessionReserve:10}]) {
      await expect(api.setAllowanceLimits(limits)).rejects.toMatchObject({code:"BAD_REQUEST"});
    }
    await expect(ctx.unauthedAPICaller.swipeIntelligence.setAllowanceLimits({weeklyReserve:0,sessionReserve:0})).rejects.toMatchObject({code:"UNAUTHORIZED"});
    await api.setAllowanceLimits({weeklyReserve:0,sessionReserve:50});
    expect(await api.allowanceSettings()).toMatchObject({weeklyReserve:0,sessionReserve:50});
  });
  test<CustomTestContext>("host observation preserves configured reserves and is scoped to the active image owner", async (ctx) => {
    const api=await seed(ctx,false);
    await api.setAllowanceLimits({weeklyReserve:25,sessionReserve:10});
    expect(observeAllowance(ctx.db,{weeklyRemaining:24,sessionRemaining:99},1234)).toEqual({weeklyReserve:25,sessionReserve:10});
    expect(await api.allowanceSettings()).toMatchObject({weeklyRemaining:24,sessionRemaining:99,checkedAt:1234});
    expect(await ctx.apiCallers[1].swipeIntelligence.allowanceSettings()).toMatchObject({checkedAt:null});
    observeAllowance(ctx.db,null,1235);
    expect(await api.allowanceSettings()).toMatchObject({weeklyReserve:25,weeklyRemaining:null,checkedAt:1235});
    const other=ctx.db.select().from(users).where(eq(users.email,"test2@test.com")).get()!;
    await ctx.db.insert(bookmarks).values({id:"other-image",userId:other.id,type:BookmarkTypes.ASSET});
    await ctx.db.insert(bookmarkAssets).values({id:"other-image",assetId:"other-asset",assetType:"image"});
    expect(observeAllowance(ctx.db,{weeklyRemaining:99,sessionRemaining:99})).toBeNull();
    expect(await api.allowanceSettings()).toMatchObject({checkedAt:1235});
  });

  test<CustomTestContext>("explicit requests are owner scoped and idempotent while automatic is off", async (ctx) => {
    const api=await seed(ctx,false);
    await expect(ctx.apiCallers[1].swipeIntelligence.requestAnalysis(input)).rejects.toMatchObject({code:"NOT_FOUND"});
    await expect(ctx.unauthedAPICaller.swipeIntelligence.requestAnalysis(input)).rejects.toMatchObject({code:"UNAUTHORIZED"});
    await api.requestAnalysis(input); const first=await api.get(input);
    expect(first.analysis).toMatchObject({status:"pending",manualRequested:true});
    await api.requestAnalysis(input);expect(await api.get(input)).toEqual(first);
    expect((await api.queueSettings()).enabled).toBe(false);
    await ctx.db.update(swipeImageIntelligence).set({status:"running"}).where(eq(swipeImageIntelligence.bookmarkId,input.bookmarkId));
    await expect(api.requestAnalysis(input)).rejects.toMatchObject({code:"CONFLICT"});
    await ctx.db.update(swipeImageIntelligence).set({status:"uncertain",manualRequested:false}).where(eq(swipeImageIntelligence.bookmarkId,input.bookmarkId));
    await expect(api.requestAnalysis(input)).rejects.toMatchObject({code:"BAD_REQUEST"});
    await api.requestAnalysis({...input,retryUncertain:true});expect((await api.get(input)).analysis?.status).toBe("pending");
    await ctx.db.update(bookmarks).set({archived:true}).where(eq(bookmarks.id,input.bookmarkId));
    await expect(api.requestAnalysis(input)).rejects.toMatchObject({code:"NOT_FOUND"});
  });
  test<CustomTestContext>("does not overwrite successful metadata or accept stale revisions", async (ctx) => {
    const api=await seed(ctx);
    await expect(api.requestAnalysis(input)).rejects.toMatchObject({code:"CONFLICT"});
    await expect(api.requestAnalysis({...input,assetId:"other"})).rejects.toMatchObject({code:"NOT_FOUND"});
    expect((await api.get(input)).analysis?.result).toEqual(result);
  });
  test<CustomTestContext>("automatic analysis is opt-in and owner scoped", async (ctx) => {
    const api = await seed(ctx);
    expect(await api.queueSettings()).toEqual({ enabled:false,total:1,waiting:0,running:0,analyzed:1,needsAttention:0 });
    expect(await ctx.apiCallers[1].swipeIntelligence.queueSettings()).toMatchObject({enabled:false,total:0});
    await api.setAutomatic({enabled:true});
    expect((await api.queueSettings()).enabled).toBe(true);
    expect((await ctx.apiCallers[1].swipeIntelligence.queueSettings()).enabled).toBe(false);
    await api.setAutomatic({enabled:false});
    expect((await api.queueSettings()).enabled).toBe(false);
    expect((await api.get(input)).analysis?.result).toEqual(result);
    await expect(ctx.unauthedAPICaller.swipeIntelligence.setAutomatic({enabled:true})).rejects.toMatchObject({code:"UNAUTHORIZED"});
  });
  test<CustomTestContext>("queue counts exclude archived images and stale analysis", async (ctx) => {
    const api = await seed(ctx);
    await ctx.db.update(bookmarkAssets).set({assetId:"replacement"}).where(eq(bookmarkAssets.id,input.bookmarkId));
    expect(await api.queueSettings()).toMatchObject({total:1,waiting:1,analyzed:0});
    await ctx.db.update(bookmarks).set({archived:true}).where(eq(bookmarks.id,input.bookmarkId));
    expect(await api.queueSettings()).toMatchObject({total:0,waiting:0});
  });
  test<CustomTestContext>("returns the current asset's analysis and palette", async (ctx)=> {
    const api=await seed(ctx); const data=await api.get(input);
    expect(data.analysis?.result).toEqual(result); expect(data.palette).toEqual([{hex:"#123456",proportion:1}]);
  });
  test<CustomTestContext>("missing data stays missing", async (ctx)=> {
    const api=await seed(ctx,false); expect(await api.get(input)).toEqual({analysis:null,palette:null});
  });
  test<CustomTestContext>("blocks unauthenticated and other users", async (ctx)=> {
    await seed(ctx);
    await expect(ctx.unauthedAPICaller.swipeIntelligence.get(input)).rejects.toMatchObject({code:"UNAUTHORIZED"});
    await expect(ctx.apiCallers[1].swipeIntelligence.get(input)).rejects.toMatchObject({code:"NOT_FOUND"});
    await expect(ctx.apiCallers[1].swipeIntelligence.updateKeywords({...input,updatedAt:new Date(1000),keywords:["other"]})).rejects.toMatchObject({code:"NOT_FOUND"});
  });
  test<CustomTestContext>("edits keywords only and protects tags", async (ctx)=> {
    const api=await seed(ctx);
    await ctx.apiCallers[0].bookmarks.updateTags({bookmarkId:input.bookmarkId,attach:[{tagName:"personal"}],detach:[]});
    const before=ctx.db.select().from(tagsOnBookmarks).all();
    await api.updateKeywords({...input,updatedAt:new Date(1000),keywords:[" New ","new"]});
    const data=await api.get(input);
    expect(data.analysis?.result).toEqual({...result,keywords:["new"]});
    expect(getTestQueueMocks().triggerSearchReindex).toHaveBeenCalledWith(input.bookmarkId);
    expect(ctx.db.select().from(tagsOnBookmarks).all()).toEqual(before);
  });
  test<CustomTestContext>("rejects stale edits", async (ctx)=> {
    const api=await seed(ctx); await api.updateKeywords({...input,updatedAt:new Date(1000),keywords:[]});
    await expect(api.updateKeywords({...input,updatedAt:new Date(1000),keywords:["old"]})).rejects.toMatchObject({code:"CONFLICT"});
  });
  test<CustomTestContext>("does not expose old metadata after asset replacement", async (ctx)=> {
    const api=await seed(ctx); await ctx.db.update(bookmarkAssets).set({assetId:"replacement"}).where(eq(bookmarkAssets.id,input.bookmarkId));
    await expect(api.get(input)).rejects.toMatchObject({code:"NOT_FOUND"});
    expect(await api.get({...input,assetId:"replacement"})).toEqual({analysis:null,palette:null});
  });
  test<CustomTestContext>("explicit tag promotion uses the existing human tag path", async (ctx)=> {
    const api=await seed(ctx);
    await ctx.apiCallers[0].bookmarks.updateTags({bookmarkId:input.bookmarkId,attach:[{tagName:"dark humor"}],detach:[]});
    expect(ctx.db.select().from(tagsOnBookmarks).all()).toMatchObject([{attachedBy:"human"}]);
    expect((await api.get(input)).analysis?.result).toEqual(result);
  });
});
