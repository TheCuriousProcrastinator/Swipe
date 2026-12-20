import { z } from "zod";

export const USER_LOCAL_SETTINGS_COOKIE_NAME = "hoarder-user-local-settings";

const zBookmarkGridLayout = z.enum(["grid", "list", "masonry", "compact", "clean"]);
export type BookmarkViewMode = z.infer<typeof zBookmarkGridLayout>;
export type BookmarksLayoutTypes = Exclude<BookmarkViewMode, "clean">;

export function galleryLayout(mode: BookmarkViewMode): BookmarksLayoutTypes {
  return mode === "clean" ? "masonry" : mode;
}

export const zUserLocalSettings = z.object({
  bookmarkGridLayout: zBookmarkGridLayout.optional().default("masonry"),
  lang: z.string().optional().default("en"),
  gridColumns: z.number().min(1).max(6).optional().default(5),
  showNotes: z.boolean().optional().default(false),
  showTags: z.boolean().optional().default(false),
  showTitle: z.boolean().optional().default(true),
  showNewItemCard: z.boolean().optional().default(false),
  imageFit: z.enum(["cover", "contain"]).optional().default("cover"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export type UserLocalSettings = z.infer<typeof zUserLocalSettings>;

export function parseUserLocalSettings(str: string | undefined) {
  try {
    return zUserLocalSettings.parse(JSON.parse(str ?? "{}"));
  } catch {
    return undefined;
  }
}

export function defaultUserLocalSettings() {
  return zUserLocalSettings.parse({});
}
