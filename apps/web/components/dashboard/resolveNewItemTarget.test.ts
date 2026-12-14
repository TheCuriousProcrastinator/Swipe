import { describe, expect, it } from "vitest";
import type { ZGetBookmarksRequest } from "@karakeep/shared/types/bookmarks";
import { resolveNewItemTarget } from "./resolveNewItemTarget";

const library: ZGetBookmarksRequest = { sortOrder: "desc", includeContent: false };
const collection = { ...library, listId: "ads" };
const tag = { ...library, tagId: "advertising" };

describe("global capture destination", () => {
  it.each(["/dashboard/tags", "/dashboard/highlights", "/dashboard/search", "/dashboard/lists", "/dashboard/wrapped"])(
    "uses the library on %s even if a previous grid query is still present",
    (path) => {
      expect(resolveNewItemTarget(path, collection)).toEqual(library);
      expect(resolveNewItemTarget(path, null)).toEqual(library);
    },
  );
  it("preserves the current editable collection or tag", () => {
    expect(resolveNewItemTarget("/dashboard/lists/ads", collection)).toBe(collection);
    expect(resolveNewItemTarget("/dashboard/tags/advertising", tag)).toBe(tag);
  });
  it("does not reuse another collection or tag during navigation", () => {
    expect(resolveNewItemTarget("/dashboard/lists/other", collection)).toEqual(library);
    expect(resolveNewItemTarget("/dashboard/tags/other", tag)).toEqual(library);
  });
  it("does not infer a destination for a smart or read-only collection", () => {
    expect(resolveNewItemTarget("/dashboard/lists/readonly", null)).toEqual(library);
  });
  it("preserves favourites, archive and the main library only on their own routes", () => {
    const favourites = { ...library, favourited: true };
    const archive = { ...library, archived: true };
    const main = { ...library, archived: false };
    expect(resolveNewItemTarget("/dashboard/favourites", favourites)).toBe(favourites);
    expect(resolveNewItemTarget("/dashboard/archive", archive)).toBe(archive);
    expect(resolveNewItemTarget("/dashboard/bookmarks", main)).toBe(main);
    expect(resolveNewItemTarget("/dashboard/search", archive)).toEqual(library);
    expect(resolveNewItemTarget("/dashboard/bookmarks", favourites)).toEqual(library);
  });
  it("falls back for an unknown route or missing pathname", () => {
    expect(resolveNewItemTarget(null, collection)).toEqual(library);
    expect(resolveNewItemTarget("/dashboard/unknown", collection)).toEqual(library);
  });
});
