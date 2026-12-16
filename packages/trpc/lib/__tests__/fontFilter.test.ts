import { expect, it } from "vitest";
import { getInMemoryDB } from "@karakeep/db/drizzle";
import { bookmarkAssets, bookmarks, users } from "@karakeep/db/schema";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { getBookmarkIdsFromMatcher } from "../search";
import type { AuthedContext } from "../..";

it("scopes fonts to the owner and separates them from media", async()=>{
  const db=getInMemoryDB(true);
  await db.insert(users).values([{id:"u",name:"Test",email:"u@example.com",role:"user"},{id:"v",name:"Other",email:"v@example.com",role:"user"}]);
  await db.insert(bookmarks).values([{id:"font",type:BookmarkTypes.ASSET,userId:"u"},{id:"image",type:BookmarkTypes.ASSET,userId:"u"},{id:"other",type:BookmarkTypes.ASSET,userId:"v"}]);
  await db.insert(bookmarkAssets).values([{id:"font",assetId:"f",assetType:"font"},{id:"image",assetId:"i",assetType:"image"},{id:"other",assetId:"o",assetType:"font"}]);
  const ctx={db,user:{id:"u"}} as AuthedContext;
  expect(await getBookmarkIdsFromMatcher(ctx,{type:"font",inverse:false})).toEqual(["font"]);
  expect(await getBookmarkIdsFromMatcher(ctx,{type:"font",inverse:true})).toEqual(["image"]);
  expect(await getBookmarkIdsFromMatcher(ctx,{type:"type",typeName:BookmarkTypes.ASSET,inverse:false})).toEqual(["image"]);
  expect(await getBookmarkIdsFromMatcher(ctx,{type:"type",typeName:BookmarkTypes.ASSET,inverse:true})).toEqual(["font"]);
});
