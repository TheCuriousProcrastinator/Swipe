import { and, eq, inArray } from "drizzle-orm";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { db } from "@karakeep/db";
import { assets, AssetTypes, bookmarkLinks, bookmarks, highlights } from "@karakeep/db/schema";
import { newAssetId, QuotaService, saveAsset, silentDeleteAsset } from "@karakeep/shared-server";
import serverConfig from "@karakeep/shared/config";
import { tweetDisplayTitle, tweetForUrl, tweetMediaUrl, type TweetCore, type TweetData } from "@karakeep/shared/swipe/tweet";
import type { CrawlContext, Crawler } from "./common";

// Bounded by the normal per-asset limit and a separate per-post cap. No HTML,
// external players, manifests or arbitrary media URLs are persisted.
const POST_LIMIT = 100 * 1024 * 1024;
const IMAGE_LIMIT = 12 * 1024 * 1024;
const EXT = {"image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/gif":"gif", "video/mp4":"mp4"} as const;
type Mime = keyof typeof EXT;

export function verifiedTweetMime(header: Buffer, contentType: string, kind: "image" | "video"): Mime | null {
  let mime: Mime | null = null;
  if (header.length >= 12) {
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) mime = "image/jpeg";
    else if (header.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) mime = "image/png";
    else if (header.toString("ascii",0,4) === "RIFF" && header.toString("ascii",8,12) === "WEBP") mime = "image/webp";
    else if (["GIF87a","GIF89a"].includes(header.toString("ascii",0,6))) mime = "image/gif";
    else if (header.toString("ascii",4,8) === "ftyp") mime = "video/mp4";
  }
  const declared = contentType.split(";")[0].trim().toLowerCase();
  return mime && mime.startsWith(kind+"/") && (declared === mime || declared === "application/octet-stream") ? mime : null;
}

async function verifyMedia(buffer: Buffer, mime: Mime, signal: AbortSignal) {
  signal.throwIfAborted();
  if (mime !== "video/mp4") {
    // Verify that a raster decoder can actually read the downloaded bytes.
    await sharp(buffer,{limitInputPixels:32_000_000,failOn:"warning"})
      .resize({width:16,height:16,fit:"inside",withoutEnlargement:true}).toBuffer();
  } else {
    const dir = await mkdtemp(path.join(tmpdir(),"swipe-x-"));
    try {
      const file = path.join(dir,"video.mp4");
      await writeFile(file,buffer,{mode:0o600,signal});
      const {stdout} = await promisify(execFile)("ffprobe",["-v","error","-protocol_whitelist","file","-f","mov","-show_streams","-of","json",file],{timeout:10_000,maxBuffer:256*1024,signal});
      const streams = JSON.parse(String(stdout)).streams as {codec_type?:string;width?:number;height?:number;disposition?:{attached_pic?:number}}[] | undefined;
      if (!Array.isArray(streams) || !streams.some(s=>s.codec_type==="video" && !s.disposition?.attached_pic && Number.isSafeInteger(s.width) && Number.isSafeInteger(s.height) && (s.width ?? 0)>0 && (s.height ?? 0)>0 && (s.width ?? 0)*(s.height ?? 0)<=64_000_000)) throw new Error("Invalid MP4 video");
    } finally { await rm(dir,{recursive:true,force:true}); }
  }
  signal.throwIfAborted();
}

export function tweetMediaComplete(tweet: TweetData): boolean {
  const complete = (post: TweetCore) => (!post.avatar || !!post.avatarAssetId) && post.media.every(m =>
    m.kind === "photo" ? !!m.imageAssetId : !!m.videoAssetId && (!m.image || !!m.imageAssetId));
  return complete(tweet) && (!tweet.quote || complete(tweet.quote));
}

/** Capture actual media, commit references and retire only known crawler-owned assets.
 * Existing PDFs, full-page archives, pre-crawled archives, manual uploads and
 * highlighted reader content have no safe automatic-deletion provenance. */
export async function persistSwipeTweet(ctx: CrawlContext, crawler: Pick<Crawler,"fetchAsset">, fresh: TweetData): Promise<void> {
  const {bookmarkId,userId,url} = ctx;
  const existing = db.select({data:bookmarkLinks.tweetData,title:bookmarkLinks.title}).from(bookmarkLinks)
    .innerJoin(bookmarks,eq(bookmarks.id,bookmarkLinks.id))
    .where(and(eq(bookmarkLinks.id,bookmarkId),eq(bookmarks.userId,userId),eq(bookmarkLinks.url,url))).get();
  if (!existing) throw new Error("Tweet bookmark changed");
  const previous = tweetForUrl(url,existing.data);
  const owned = new Set(db.select({id:assets.id}).from(assets).where(and(eq(assets.bookmarkId,bookmarkId),eq(assets.userId,userId))).all().map(a=>a.id));
  const staged: (typeof assets.$inferInsert)[] = [];
  const stored = new Map<string,string>();
  const reuse = (post: TweetCore) => {
    if (post.avatar && post.avatarAssetId && owned.has(post.avatarAssetId)) stored.set(post.avatar,post.avatarAssetId);
    for (const item of post.media) {
      if (item.image && item.imageAssetId && owned.has(item.imageAssetId)) stored.set(item.image,item.imageAssetId);
      if (item.video && item.videoAssetId && owned.has(item.videoAssetId)) stored.set(item.video,item.videoAssetId);
    }
  };
  if (previous) { reuse(previous); if (previous.quote) reuse(previous.quote); }
  let total = 0;
  const configuredLimit = Math.max(0,serverConfig.maxAssetSizeMb * 1024 * 1024);
  // Bound the entire optional media phase; the text remains useful if a CDN
  // stalls or an attachment exceeds quota. Parent cancellation still propagates.
  const mediaSignal = AbortSignal.any([ctx.abortSignal,AbortSignal.timeout(60_000)]);
  async function store(raw: string | null, kind: "image" | "video"): Promise<string | undefined> {
    const source = tweetMediaUrl(raw,kind);
    if (!source) return undefined;
    const cached = stored.get(source);
    if (cached) return cached;
    const limit = Math.min(configuredLimit,POST_LIMIT-total,kind === "image" ? IMAGE_LIMIT : POST_LIMIT);
    if (limit <= 0 || mediaSignal.aborted) return undefined;
    let id: string | undefined;
    try {
      const signal = AbortSignal.any([mediaSignal,AbortSignal.timeout(kind === "image" ? 10_000 : 40_000)]);
      const {body,contentType} = await crawler.fetchAsset({...ctx,abortSignal:signal},source,"X post media");
      const chunks: Buffer[] = []; let bytes = 0;
      for await (const chunk of body) {
        signal.throwIfAborted();
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += b.byteLength;
        if (bytes > limit) return undefined;
        chunks.push(b);
      }
      signal.throwIfAborted();
      const buffer = Buffer.concat(chunks);
      const mime = verifiedTweetMime(buffer,contentType,kind);
      if (!mime) return undefined;
      await verifyMedia(buffer,mime,signal);
      const quotaApproved = await QuotaService.checkStorageQuota(db,userId,total+bytes);
      id = newAssetId();
      const fileName = `swipe-x-${fresh.id}-${staged.length+1}.${EXT[mime]}`;
      await saveAsset({userId,assetId:id,asset:buffer,metadata:{contentType:mime,fileName},quotaApproved});
      staged.push({id,userId,bookmarkId,assetType:AssetTypes.USER_UPLOADED,contentType:mime,fileName,size:bytes});
      stored.set(source,id); total += bytes;
      return id;
    } catch {
      if (id) await silentDeleteAsset(userId,id);
      ctx.abortSignal.throwIfAborted();
      return undefined;
    }
  }
  async function localize(post: TweetCore): Promise<TweetCore> {
    const avatarAssetId = await store(post.avatar,"image");
    const media: TweetCore["media"] = [];
    for (const m of post.media) {
      const imageAssetId = await store(m.image,"image");
      const videoAssetId = await store(m.video,"video");
      media.push({...m,imageAssetId,videoAssetId});
    }
    return {...post,avatarAssetId,media};
  }
  let committed = false;
  let redundant: string[] = [];
  try {
    const core = await localize(fresh);
    const quote = fresh.quote ? await localize(fresh.quote) : null;
    const tweet: TweetData = {...core,quote};
    ctx.abortSignal.throwIfAborted();
    db.transaction(tx => {
      const current = tx.select({data:bookmarkLinks.tweetData}).from(bookmarkLinks)
        .innerJoin(bookmarks,eq(bookmarks.id,bookmarkLinks.id))
        .where(and(eq(bookmarkLinks.id,bookmarkId),eq(bookmarks.userId,userId),eq(bookmarkLinks.url,url))).get();
      if (!current || JSON.stringify(current.data) !== JSON.stringify(existing.data)) throw new Error("Tweet changed during capture");
      const hasHighlights = !!tx.select({id:highlights.id}).from(highlights).where(eq(highlights.bookmarkId,bookmarkId)).limit(1).get();
      const complete = tweetMediaComplete(tweet);
      const cleanupTypes = [AssetTypes.LINK_SCREENSHOT,AssetTypes.LINK_BANNER_IMAGE,...(!hasHighlights ? [AssetTypes.LINK_HTML_CONTENT] : [])];
      if (complete) {
        redundant = tx.select({id:assets.id}).from(assets).where(and(eq(assets.bookmarkId,bookmarkId),eq(assets.userId,userId),inArray(assets.assetType,cleanupTypes))).all().map(a=>a.id);
        if (redundant.length) tx.delete(assets).where(and(eq(assets.bookmarkId,bookmarkId),eq(assets.userId,userId),inArray(assets.id,redundant))).run();
      }
      if (staged.length) tx.insert(assets).values(staged).run();
      tx.update(bookmarkLinks).set({
        tweetData:tweet, title:existing.title ?? tweetDisplayTitle(tweet),
        description:tweet.text, author:`${tweet.name} (@${tweet.username})`, publisher:"X",
        datePublished:tweet.date ? new Date(tweet.date) : null, crawledAt:new Date(), crawlStatusCode:200,
        imageUrl:null,
        ...(complete && !hasHighlights ? {htmlContent:null,contentAssetId:null,readerViewStatus:"unavailable" as const,readerViewScore:null,readerViewReasons:null,readerViewClassifierVersion:null} : {}),
      }).where(eq(bookmarkLinks.id,bookmarkId)).run();
    },{behavior:"immediate"});
    committed = true;
    for (const id of redundant) await silentDeleteAsset(userId,id);
    ctx.log.info(`Structured X capture saved; ${staged.length} new local media files, ${redundant.length} redundant crawler assets retired`);
  } finally {
    if (!committed) for (const item of staged) await silentDeleteAsset(userId,item.id);
  }
}
