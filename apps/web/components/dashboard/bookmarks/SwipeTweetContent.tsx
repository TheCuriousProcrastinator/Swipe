"use client";

import { useState } from "react";
import { Play, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import { tweetMediaUrl, type TweetCore, type TweetData, type TweetMedia } from "@karakeep/shared/swipe/tweet";

type Mode = "masonry" | "grid" | "detail";

function Avatar({ url, assetId }: { url: string | null; assetId?: string }) {
  const remote = tweetMediaUrl(url, "image");
  const [localFailed, setLocalFailed] = useState(false);
  const src = assetId && !localFailed ? getAssetUrl(assetId) : remote;
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img src={src} alt="" width={36} height={36} referrerPolicy="no-referrer" loading="lazy" onError={() => assetId && !localFailed ? setLocalFailed(true) : setFailed(true)} className="size-9 shrink-0 rounded-full object-cover" />
  ) : (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><UserRound className="size-5" aria-hidden /></div>
  );
}

function Attachment({ item, mode }: { item: TweetMedia; mode: Mode }) {
  const [imageLocalFailed,setImageLocalFailed] = useState(false);
  const [videoLocalFailed,setVideoLocalFailed] = useState(false);
  const image = item.imageAssetId && !imageLocalFailed ? getAssetUrl(item.imageAssetId) : tweetMediaUrl(item.image, "image");
  const video = item.videoAssetId && !videoLocalFailed ? getAssetUrl(item.videoAssetId) : tweetMediaUrl(item.video, "video");
  const [failed, setFailed] = useState(false);
  if (item.kind === "video" && mode === "detail" && video && !failed) {
    return <video src={video} poster={image ?? undefined} controls playsInline preload="none" onError={() => item.videoAssetId && !videoLocalFailed ? setVideoLocalFailed(true) : setFailed(true)} className="max-h-[70vh] w-full rounded-lg bg-black object-contain" aria-label={item.alt || "Post video"} />;
  }
  if (!image && item.kind !== "video") return null;
  return (
    <div className="relative overflow-hidden rounded-lg bg-muted/50">
      {image && !(failed && item.kind === "photo") ? <img src={image} alt={item.alt || (item.kind === "video" ? "Video preview" : "Post image")} loading="lazy" referrerPolicy="no-referrer" onError={() => item.imageAssetId && !imageLocalFailed ? setImageLocalFailed(true) : item.kind === "photo" ? setFailed(true) : undefined} className={cn("block h-auto w-full object-contain", mode === "grid" ? "max-h-24" : mode === "masonry" ? "max-h-72" : "max-h-[70vh]")} /> : <div className="flex h-20 items-center justify-center px-2 text-xs text-muted-foreground">{item.kind === "video" ? "Video" : "Image unavailable"}</div>}
      {item.kind === "video" && <span className="pointer-events-none absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-black/70 p-2 text-white"><Play fill="currentColor" className="size-4" aria-hidden /></span></span>}
    </div>
  );
}

function Post({ tweet, mode, quote = false }: { tweet: TweetCore; mode: Mode; quote?: boolean }) {
  const date = tweet.date && Number.isFinite(Date.parse(tweet.date)) ? new Date(tweet.date) : null;
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className={cn("flex min-w-0 items-center gap-2", mode !== "detail" && !quote && "pr-10")}>
        <Avatar key={tweet.avatarAssetId ?? tweet.avatar ?? tweet.username} url={tweet.avatar} assetId={tweet.avatarAssetId} />
        <div className="min-w-0">
          <div className="truncate font-semibold text-foreground" title={tweet.name}>{tweet.name}</div>
          <div className="truncate text-xs text-muted-foreground">@{tweet.username}</div>
        </div>
      </div>
      {tweet.text && <p className={cn("whitespace-pre-wrap break-words text-foreground [overflow-wrap:anywhere]", mode === "grid" && "line-clamp-5 text-sm", mode === "masonry" && "text-sm", mode === "detail" && "text-base leading-relaxed")}>{tweet.text}</p>}
      {tweet.media.length > 0 && <div className={cn("grid gap-1.5", tweet.media.length > 1 && "grid-cols-2")}>{tweet.media.map((item, index) => <Attachment key={`${tweet.id}-${index}-${item.imageAssetId ?? item.image}-${item.videoAssetId ?? item.video}`} item={item} mode={mode} />)}</div>}
      {date && <time dateTime={date.toISOString()} className="text-xs text-muted-foreground">{date.toLocaleDateString("en-US", {year:"numeric",month:"short",day:"numeric",timeZone:"UTC"})}</time>}
    </div>
  );
}

/** One presentation for gallery and detail; no engagement fields or X scripts. */
export function SwipeTweetContent({ tweet, mode }: { tweet: TweetData; mode: Mode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Post tweet={tweet} mode={mode} />
      {tweet.quote && <div className="rounded-lg border border-border p-2.5"><Post tweet={tweet.quote} mode={mode} quote />{mode === "detail" && <a href={`https://x.com/i/status/${tweet.quote.id}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-muted-foreground hover:underline">View quoted post on X</a>}</div>}
    </div>
  );
}
