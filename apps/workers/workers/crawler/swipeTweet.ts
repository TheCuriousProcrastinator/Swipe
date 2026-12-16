import { normalizeTweet, tweetEndpoint, tweetId, type TweetData } from "@karakeep/shared/swipe/tweet";
import type { CrawlContext, Crawler } from "./common";

const maxBytes = 512 * 1024;

/** Reuse the existing crawler's proxy/sandbox and cancellation boundary. */
export async function fetchSwipeTweet(ctx: CrawlContext, crawler: Pick<Crawler, "fetchAsset">): Promise<TweetData | null> {
  const id = tweetId(ctx.url);
  const endpoint = id && tweetEndpoint(id);
  if (!id || !endpoint) return null;
  const signal = AbortSignal.any([ctx.abortSignal, AbortSignal.timeout(8000)]);
  try {
    const { body, contentType } = await crawler.fetchAsset({...ctx, abortSignal: signal}, endpoint, "X post metadata");
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of body) {
      signal.throwIfAborted();
      if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") return null;
      const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += data.byteLength;
      if (bytes > maxBytes) return null;
      chunks.push(data);
    }
    signal.throwIfAborted();
    return normalizeTweet(JSON.parse(Buffer.concat(chunks).toString("utf8")), id);
  } catch {
    ctx.abortSignal.throwIfAborted();
    return null;
  }
}
