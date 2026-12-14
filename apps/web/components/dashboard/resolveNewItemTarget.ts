import type { ZGetBookmarksRequest } from "@karakeep/shared/types/bookmarks";

const libraryTarget: ZGetBookmarksRequest = {
  sortOrder: "desc",
  includeContent: false,
};

export function resolveNewItemTarget(
  pathname: string | null,
  query: ZGetBookmarksRequest | null,
): ZGetBookmarksRequest {
  // Only editable grids register a query. Never infer a destination from a
  // URL alone: smart collections and viewer-only collections must not get one.
  if (!query || !pathname) return libraryTarget;
  const path = pathname.replace(/\/$/, "");
  const expectedPath = query.listId
    ? `/dashboard/lists/${encodeURIComponent(query.listId)}`
    : query.tagId
      ? `/dashboard/tags/${encodeURIComponent(query.tagId)}`
      : query.rssFeedId
        ? null
        : query.favourited
          ? "/dashboard/favourites"
          : query.archived
            ? "/dashboard/archive"
            : "/dashboard/bookmarks";
  return path === expectedPath ? query : libraryTarget;
}
