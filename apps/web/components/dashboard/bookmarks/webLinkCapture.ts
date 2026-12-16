import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";

// Both single-URL and multi-URL web capture must set the origin explicitly.
// Do not infer web origin from a missing source on the server.
export function webLinkCapture(url: string) {
  return { type: BookmarkTypes.LINK, url, source: "web" as const } as const;
}
