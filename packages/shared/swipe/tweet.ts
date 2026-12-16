import { z } from "zod";

const hosts = new Set(["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);
const idPattern = /^[1-9]\d{0,19}$/;

/** Only actual post URLs, never a substring match or arbitrary URL fetch. */
export function tweetId(input: string): string | null {
  try {
    const url = new URL(input);
    if (!["https:", "http:"].includes(url.protocol) || !hosts.has(url.hostname) || url.username || url.password || url.port) return null;
    const match = /^\/(?:[A-Za-z0-9_]{1,15}\/status|i\/web\/status)\/([1-9]\d{0,19})(?:\/(?:photo|video)\/[1-4])?\/?$/.exec(url.pathname);
    return match?.[1] ?? null;
  } catch { return null; }
}

export function tweetEndpoint(id: string): string | null {
  if (!idPattern.test(id)) return null;
  // Same token calculation as the existing React Tweet syndication client.
  const token = ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
  return `https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${token}`;
}

const localAssetId = z.string().uuid().optional();
const mediaSchema = z.object({ imageAssetId: localAssetId, videoAssetId: localAssetId, kind: z.enum(["photo", "video"]), image: z.string().max(4096).nullable(), video: z.string().max(4096).nullable(), alt: z.string().max(2000) });
const coreSchema = z.object({ avatarAssetId: localAssetId, id: z.string().regex(idPattern), name: z.string().max(200), username: z.string().regex(/^[A-Za-z0-9_]{1,15}$/), avatar: z.string().max(4096).nullable(), text: z.string().max(100_000), date: z.string().max(40).nullable(), media: z.array(mediaSchema).max(4) });
export const tweetDataSchema = coreSchema.extend({ quote: coreSchema.nullable() });
export type TweetData = z.infer<typeof tweetDataSchema>;
export type TweetCore = z.infer<typeof coreSchema>;
export type TweetMedia = z.infer<typeof mediaSchema>;

type Dict = Record<string, unknown>;
const obj = (value: unknown): Dict => value && typeof value === "object" && !Array.isArray(value) ? value as Dict : {};
const str = (value: unknown): string => typeof value === "string" ? value : "";
const arr = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

/** The UI must never render remote media from arbitrary or executable URLs. */
export function tweetMediaUrl(value: unknown, kind: "image" | "video"): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hostname !== (kind === "image" ? "pbs.twimg.com" : "video.twimg.com")) return null;
    return url.href;
  } catch { return null; }
}

function decodeText(value: string) {
  const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'" };
  return value.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, match => entities[match] ?? match);
}

function bestVideo(values: unknown): string | null {
  const options = arr(values).flatMap(value => {
    const v = obj(value);
    const mime = str(v.content_type) || str(v.type);
    const raw = str(v.url) || str(v.src);
    const url = tweetMediaUrl(raw, "video");
    if (!url || (mime && mime !== "video/mp4") || !new URL(url).pathname.endsWith(".mp4")) return [];
    return [{ url, bitrate: typeof v.bitrate === "number" && Number.isFinite(v.bitrate) ? v.bitrate : 0 }];
  });
  options.sort((a, b) => b.bitrate - a.bitrate);
  return options[0]?.url ?? null;
}

function normalizeCore(value: unknown): TweetCore | null {
  const p = obj(value), user = obj(p.user), id = str(p.id_str), username = str(user.screen_name), name = str(user.name).trim();
  if (!idPattern.test(id) || !/^[A-Za-z0-9_]{1,15}$/.test(username) || !name) return null;
  const note = obj(p.note_tweet);
  const noteResult = obj(obj(note.note_tweet_results).result);
  let text = str(noteResult.text) || str(note.text) || str(p.full_text) || str(p.text);
  const media: TweetMedia[] = [];
  const mediaLinks = new Set<string>();
  const video = obj(p.video);
  for (const item of arr(p.mediaDetails).slice(0, 4)) {
    const m = obj(item);
    const image = tweetMediaUrl(m.media_url_https ?? m.media_url, "image");
    const kind = m.type === "video" || m.type === "animated_gif" ? "video" : m.type === "photo" ? "photo" : null;
    if (!kind) continue;
    const clip = kind === "video" ? bestVideo(obj(m.video_info).variants) ?? (media.some(x => x.kind === "video") ? null : bestVideo(video.variants)) : null;
    const poster = image ?? (kind === "video" ? tweetMediaUrl(video.poster, "image") : null);
    if (!poster && !clip) continue;
    media.push({ kind, image: poster, video: clip, alt: str(m.ext_alt_text).slice(0, 2000) });
    if (str(m.url)) mediaLinks.add(str(m.url));
  }
  if (!media.length) {
    for (const item of arr(p.photos).slice(0, 4)) {
      const photo = obj(item), image = tweetMediaUrl(photo.url, "image");
      if (image) media.push({ kind: "photo", image, video: null, alt: str(photo.altText).slice(0, 2000) });
    }
    const clip = bestVideo(video.variants), poster = tweetMediaUrl(video.poster, "image");
    if ((clip || poster) && media.length < 4) media.push({ kind: "video", image: poster, video: clip, alt: "" });
  }
  const entities = obj(p.entities);
  if (media.length) for (const item of arr(entities.media)) if (str(obj(item).url)) mediaLinks.add(str(obj(item).url));
  const quoteId = str(obj(p.quoted_tweet).id_str);
  if (idPattern.test(quoteId)) for (const item of arr(entities.urls)) {
    const entry = obj(item);
    if (tweetId(str(entry.expanded_url)) === quoteId && str(entry.url)) mediaLinks.add(str(entry.url));
  }
  // Strip only a trailing t.co link for an actual rendered attachment or quote.
  while (true) {
    const link = /(?:^|\s)(https?:\/\/t\.co\/[A-Za-z0-9]+)\s*$/.exec(text);
    if (!link || !mediaLinks.has(link[1])) break;
    text = text.slice(0, link.index).trimEnd();
  }
  const date = str(p.created_at), timestamp = Date.parse(date);
  const result = coreSchema.safeParse({ id, username, name: name.slice(0, 200), avatar: tweetMediaUrl(user.profile_image_url_https, "image"), text: decodeText(text).slice(0, 100_000), date: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null, media });
  return result.success ? result.data : null;
}

/** Select only content fields; never retain engagement statistics or raw HTML. */
export function normalizeTweet(value: unknown, expectedId: string): TweetData | null {
  const core = normalizeCore(value);
  if (!core || core.id !== expectedId) return null;
  const quote = normalizeCore(obj(value).quoted_tweet);
  if (!core.text.trim() && !core.media.length && !quote) return null;
  return { ...core, quote: quote?.id === core.id ? null : quote };
}

export function tweetForUrl(url: string, value: unknown): TweetData | null {
  const id = tweetId(url);
  if (!id || !value) return null;
  const parsed = tweetDataSchema.safeParse(value);
  if (!parsed.success || parsed.data.id !== id) return null;
  return parsed.data;
}

export function tweetSearchContent(tweet: TweetData): string {
  const parts = [tweet.name, `@${tweet.username}`, tweet.text, ...tweet.media.map(m => m.alt)];
  if (tweet.quote) parts.push(tweet.quote.name, `@${tweet.quote.username}`, tweet.quote.text, ...tweet.quote.media.map(m => m.alt));
  return parts.filter(Boolean).join("\n");
}

/** Display-only. Preserve distinct custom titles and ignore copied page titles. */
export function tweetDisplayTitle(
  tweet: TweetData,
  savedTitle?: string | null,
  pageTitle?: string | null,
): string {
  const flat = (value: string) => value.replace(/\s+/g, " ").trim();
  const withoutNotifications = (value: string) => flat(value).replace(/^\(\d+\+?\)\s*/, "");
  const custom = savedTitle?.trim();
  const body = flat(tweet.text);
  const copiedPageTitle = custom && pageTitle && withoutNotifications(custom) === withoutNotifications(pageTitle);
  const knownPageTitle = custom && [tweet.name, tweet.username].some(author =>
    withoutNotifications(custom) === `${author} on X: "${body}" / X` ||
    withoutNotifications(custom) === `${author} on Twitter: "${body}" / Twitter`,
  );
  if (custom && !copiedPageTitle && !knownPageTitle) return custom;
  // Keep long posts readable in the sidebar without truncating the post itself.
  const chars = Array.from(body);
  return chars.length > 120 ? `${chars.slice(0, 120).join("").trimEnd()}…` : body || `Post by ${tweet.name} (@${tweet.username})`;
}
