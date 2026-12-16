"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Tooltip,
  TooltipContent,
  TooltipPortal,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "@/lib/i18n/client";
import { useBookmarkDisplaySettings, useBookmarkLayout } from "@/lib/userLocalSettings/bookmarksLayout";
import { useUserSettings } from "@/lib/userSettings";
import { cn } from "@/lib/utils";
import { getWebsiteCover } from "@karakeep/shared/swipe/websiteCover";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import { Globe, TriangleAlert } from "lucide-react";

import type { ZBookmarkTypeLink } from "@karakeep/shared/types/bookmarks";
import {
  getBookmarkDisplayTitle,
  getSourceUrl,
  isBookmarkStillCrawling,
} from "@karakeep/shared/utils/bookmarkUtils";

import { BookmarkLayoutAdaptingCard } from "./BookmarkLayoutAdaptingCard";
import { publicIconDomain } from "./publicIconDomain";
import CardImage from "./CardImage";
import FooterLinkURL from "./FooterLinkURL";
import SocialArchiveIndicator from "./SocialArchiveIndicator";
import { instagramPostUrl } from "@karakeep/shared/swipe/socialArchive";
import { tweetForUrl, tweetId, type TweetData } from "@karakeep/shared/swipe/tweet";
import { SwipeTweetContent } from "./SwipeTweetContent";
import {
  getWebsiteCardPreviews,
  getWebsiteCardTitle,
  getWebsiteCardVisual,
  getWebsiteFallbackDescription,
  isWebsiteHomepage,
  type WebsitePreview,
} from "./websiteCardPreview";

const useOnClickUrl = (bookmark: ZBookmarkTypeLink) => {
  const userSettings = useUserSettings();
  return {
    urlTarget:
      userSettings.bookmarkClickAction === "open_original_link"
        ? ("_blank" as const)
        : ("_self" as const),
    onClickUrl:
      userSettings.bookmarkClickAction === "expand_bookmark_preview"
        ? `/dashboard/preview/${bookmark.id}`
        : bookmark.content.url,
  };
};

function LinkTitle({ bookmark }: { bookmark: ZBookmarkTypeLink }) {
  const { onClickUrl, urlTarget } = useOnClickUrl(bookmark);
  const parsedUrl = new URL(bookmark.content.url);
  return (
    <Link href={onClickUrl} target={urlTarget} rel="noreferrer">
      {getWebsiteCardTitle(
        bookmark.content.url,
        getBookmarkDisplayTitle(bookmark) ?? parsedUrl.host,
        !!bookmark.title?.trim() && bookmark.title.trim() !== bookmark.content.title?.trim(),
      )}
    </Link>
  );
}

function WebsiteFallbackIcon({ bookmark }: { bookmark: ZBookmarkTypeLink }) {
  const provider = isWebsiteHomepage(bookmark.content.url) && publicIconDomain(bookmark.content.url)
    ? `/api/swipe-website-icon?id=${encodeURIComponent(bookmark.id)}` : null;
  const sources = [bookmark.content.favicon, provider].filter((s): s is string => !!s);
  const [failed, setFailed] = useState<string[]>([]);
  const source = sources.find((s) => !failed.includes(s));
  if (!source) return <Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" />;
  return (
    <Image key={source} src={source} alt="" width={24} height={24} unoptimized
      className="size-5 shrink-0 rounded-sm object-contain"
      onError={() => setFailed((previous) => [...previous, source])}
      onLoad={(e) => { if (e.currentTarget.naturalWidth <= 1 || e.currentTarget.naturalHeight <= 1) setFailed((previous) => [...previous, source]); }} />
  );
}

function LinkImage({ bookmark, visual, className, onError }: {
  bookmark: ZBookmarkTypeLink;
  visual: Exclude<ReturnType<typeof getWebsiteCardVisual>, { kind: "none" }>;
  className?: string;
  onError: (url: string) => void;
}) {
  const { onClickUrl, urlTarget } = useOnClickUrl(bookmark);
  const { imageFit } = useBookmarkDisplaySettings();
  return (
    <Link href={onClickUrl} target={urlTarget} rel="noreferrer" tabIndex={-1}
      aria-hidden className={className}>
      <div className="relative size-full flex-1">
        {visual.kind === "image" ? (
          <CardImage key={visual.preview.url}
            className={cn(className, visual.preview.isScreenshot && imageFit === "cover" && "object-top")}
            alt="" src={visual.preview.url} isScreenshot={visual.preview.isScreenshot}
            onError={() => onError(visual.preview.url)} />
        ) : <Image className={className} alt="" fill src="/blur.avif" />}
      </div>
    </Link>
  );
}

/** The card's still there, but what's in it is only what was known beforehand. */
function CrawlFailedIcon() {
  const { t } = useTranslation();
  const label = t("preview.crawl_failed");
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <span role="img" aria-label={label} className="flex shrink-0">
          <TriangleAlert aria-hidden className="size-4 text-destructive" />
        </span>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent>{label}</TooltipContent>
      </TooltipPortal>
    </Tooltip>
  );
}

type LinkCardProps = {
  bookmark: ZBookmarkTypeLink;
  className?: string;
  bookmarkIndex?: number;
};

function TweetLinkCard({ bookmark, className, bookmarkIndex, tweet }: LinkCardProps & { tweet: TweetData }) {
  const { onClickUrl, urlTarget } = useOnClickUrl(bookmark);
  const layout = useBookmarkLayout();
  const gallery = layout === "masonry" || layout === "grid";
  const customTitle = bookmark.title?.trim() && bookmark.title.trim() !== bookmark.content.title?.trim() ? bookmark.title : undefined;
  return <BookmarkLayoutAdaptingCard
    bookmark={bookmark} className={className} bookmarkIndex={bookmarkIndex}
    contentOwnHeader wrapTags={false} image={() => null}
    title={gallery ? undefined : <Link href={onClickUrl} target={urlTarget} rel="noreferrer">{customTitle ?? `${tweet.name} (@${tweet.username})${layout === "compact" && tweet.text ? `: ${tweet.text}` : ""}`}</Link>}
    content={gallery ? <Link href={onClickUrl} target={urlTarget} rel="noreferrer" tabIndex={-1} className="block min-w-0"><SwipeTweetContent tweet={tweet} mode={layout === "masonry" ? "masonry" : "grid"} /></Link> : <Link href={onClickUrl} target={urlTarget} rel="noreferrer" tabIndex={-1} className="line-clamp-3 whitespace-pre-wrap break-words text-sm">{tweet.text}</Link>}
    footer={<a href={`https://x.com/i/status/${tweet.id}`} target="_blank" rel="noreferrer" className="truncate hover:underline">View on X</a>}
  />;
}

export default function LinkCard(props: LinkCardProps) {
  const { bookmark } = props;
  const tweet = tweetForUrl(bookmark.content.url, bookmark.content.tweetData);
  if (tweet) return <TweetLinkCard {...props} tweet={tweet} />;
  const cover = getWebsiteCover(bookmark.assets);
  // A generic X OG image is commonly the author's avatar, not the post.
  const automatic = tweetId(bookmark.content.url) ? [] : getWebsiteCardPreviews(bookmark.content);
  const previews = cover
    ? [{ url: getAssetUrl(cover.id), isScreenshot: true }, ...automatic]
    : automatic;
  // Retry when the candidate set changes, without carrying a failed URL over
  // to another bookmark. Keep state above the image slot so its removal also
  // removes the layout's banner, not just the content inside it.
  return <LinkCardContent key={JSON.stringify([bookmark.id, previews])} {...props} previews={previews} />;
}

function LinkCardContent({ bookmark: bookmarkLink, className, bookmarkIndex, previews }: LinkCardProps & { previews: WebsitePreview[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const visual = getWebsiteCardVisual(previews, failed, isBookmarkStillCrawling(bookmarkLink));
  const noPreview = visual.kind === "none";
  const title = getWebsiteCardTitle(
    bookmarkLink.content.url,
    getBookmarkDisplayTitle(bookmarkLink) ?? new URL(bookmarkLink.content.url).host,
    !!bookmarkLink.title?.trim() && bookmarkLink.title.trim() !== bookmarkLink.content.title?.trim(),
  );
  const description = noPreview ? getWebsiteFallbackDescription(bookmarkLink.content.description, title) : undefined;
  return (
    <BookmarkLayoutAdaptingCard
      title={<LinkTitle bookmark={bookmarkLink} />}
      footer={
        <span className="flex min-w-0 max-w-full items-center gap-1">
          {bookmarkLink.content.crawlStatus === "failure" && <CrawlFailedIcon />}
          {instagramPostUrl(bookmarkLink.content.url) && <SocialArchiveIndicator bookmark={bookmarkLink} />}
          <FooterLinkURL url={getSourceUrl(bookmarkLink)} />
        </span>
      }
      bookmark={bookmarkLink}
      wrapTags={false}
      emptyImageIcon={noPreview ? <WebsiteFallbackIcon key={bookmarkLink.content.url + (bookmarkLink.content.favicon ?? "")} bookmark={bookmarkLink} /> : undefined}
      emptyImageDescription={description}
      image={(_layout, className) => visual.kind === "none" ? null : (
        <LinkImage className={className} bookmark={bookmarkLink} visual={visual}
          onError={(url) => setFailed((previous) => previous.includes(url) ? previous : [...previous, url])} />
      )}
      className={className}
      bookmarkIndex={bookmarkIndex}
    />
  );
}
