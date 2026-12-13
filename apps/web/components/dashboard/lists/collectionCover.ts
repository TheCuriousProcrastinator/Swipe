import {
  BookmarkTypes,
  type ZBookmark,
} from "@karakeep/shared/types/bookmarks";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import {
  getBookmarkDisplayTitle,
  getBookmarkLinkImageUrl,
} from "@karakeep/shared/utils/bookmarkUtils";

export type CoverCandidate = {
  id: string;
  url: string;
  label: string;
};

export function getCoverCandidate(
  bookmark: ZBookmark,
): CoverCandidate | null {
  let url: string | undefined;

  if (
    bookmark.content.type === BookmarkTypes.ASSET &&
    bookmark.content.assetType === "image"
  ) {
    url = getAssetUrl(bookmark.content.assetId);
  } else if (bookmark.content.type === BookmarkTypes.LINK) {
    const image = getBookmarkLinkImageUrl(bookmark.content);
    if (image?.localAsset) {
      url = image.url;
    }
  }

  if (!url) {
    const banner = bookmark.assets.find(
      (asset) =>
        asset.assetType === "bannerImage" ||
        asset.assetType === "assetScreenshot",
    );
    if (banner) url = getAssetUrl(banner.id);
  }

  return url
    ? {
        id: bookmark.id,
        url,
        label: getBookmarkDisplayTitle(bookmark) ?? "Image",
      }
    : null;
}

export function selectCover(
  candidates: CoverCandidate[],
  selectedId: string | null,
): CoverCandidate | null {
  return (
    candidates.find((item) => item.id === selectedId) ??
    candidates[0] ??
    null
  );
}
