import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import type { CrawlContext } from "./common";
import { fetchSwipeTweet } from "./swipeTweet";

const id = "1683920951807971329";
const ctx = { url: `https://x.com/vercel/status/${id}`, abortSignal: new AbortController().signal } as CrawlContext;
const data = { id_str: id, text: "Test", user: {name:"Vercel",screen_name:"vercel"} };
function response(value: string, type = "application/json") {
  return { body: Readable.from([Buffer.from(value)]), contentType: type };
}

describe("structured tweet crawl", () => {
  it("uses the configured crawler and returns only normalized content", async () => {
    const fetchAsset = vi.fn(async () => response(JSON.stringify(data)));
    expect(await fetchSwipeTweet(ctx,{fetchAsset})).toMatchObject({id,text:"Test",username:"vercel"});
    expect(fetchAsset).toHaveBeenCalledWith(expect.objectContaining({url:ctx.url}),expect.stringContaining("https://cdn.syndication.twimg.com/tweet-result?"),"X post metadata");
  });
  it("does not fetch ordinary links", async () => {
    const fetchAsset = vi.fn(async () => response(JSON.stringify(data)));
    expect(await fetchSwipeTweet({...ctx,url:"https://example.com"},{fetchAsset})).toBeNull();
    expect(fetchAsset).not.toHaveBeenCalled();
  });
  it("falls back on HTML, invalid JSON, oversized payloads, and network failures", async () => {
    for (const res of [response("<html>blocked</html>","text/html"),response("not json"),response("x".repeat(513*1024))]) {
      expect(await fetchSwipeTweet(ctx,{fetchAsset:async () => res})).toBeNull();
    }
    expect(await fetchSwipeTweet(ctx,{fetchAsset:async () => {throw Error("blocked");}})).toBeNull();
  });
  it("propagates cancellation of the parent crawl", async () => {
    const controller = new AbortController(); controller.abort();
    await expect(fetchSwipeTweet({...ctx,abortSignal:controller.signal},{fetchAsset:async () => {throw Error("cancelled");}})).rejects.toBeDefined();
  });
});
