import { describe, expect, it } from "vitest";
import { normalizeTweet, tweetEndpoint, tweetForUrl, tweetId, tweetSearchContent } from "./tweet";

const id = "1683920951807971329";
const raw = { id_str: id, text: "First line\n\nSecond &amp; &lt;third&gt;", user: {name:"Vercel",screen_name:"vercel",profile_image_url_https:"https://pbs.twimg.com/profile_images/avatar.jpg"}, created_at:"2023-07-25T19:23:35.000Z", favorite_count:1697, conversation_count:23 };

describe("Swipe tweet cards", () => {
  it("recognizes only actual X/Twitter status URLs, including media links", () => {
    for (const url of [`https://x.com/vercel/status/${id}?s=20`, `https://twitter.com/i/web/status/${id}`, `https://mobile.twitter.com/vercel/status/${id}/photo/1`, `https://x.com/i/status/${id}`]) expect(tweetId(url)).toBe(id);
    for (const url of ["https://x.com/vercel", `https://evil.example/x.com/vercel/status/${id}`, `https://x.com.evil.example/vercel/status/${id}`, `https://x.com@evil.example/vercel/status/${id}`, `https://user@x.com/vercel/status/${id}`, `https://x.com:8443/vercel/status/${id}`, `https://x.com/vercel/status/${id}/something`, "file:///x.com/vercel/status/123"]) expect(tweetId(url)).toBeNull();
    expect(new URL(tweetEndpoint(id)!).hostname).toBe("cdn.syndication.twimg.com");
    expect(tweetEndpoint("1&url=bad")).toBeNull();
  });
  it("keeps line breaks, decodes entities and excludes engagement counters", () => {
    const data = normalizeTweet(raw,id)!;
    expect(data.text).toBe("First line\n\nSecond & <third>");
    expect(data.date).toBe(raw.created_at);
    expect(data.name).toBe("Vercel");
    expect(JSON.stringify(data)).not.toMatch(/favorite_count|conversation_count|1697/);
    expect(tweetForUrl(`https://x.com/vercel/status/${id}`,data)).toEqual(data);
    expect(tweetForUrl("https://x.com/vercel/status/123",data)).toBeNull();
    expect(normalizeTweet(raw,"123")).toBeNull();
    expect(normalizeTweet({__typename:"TweetTombstone"},id)).toBeNull();
    expect(normalizeTweet({...raw,text:""},id)).toBeNull();
  });
  it("preserves long text when supplied and removes only known attachment links", () => {
    const long = "Long post\n".repeat(300);
    expect(normalizeTweet({...raw,note_tweet:{text:long}},id)?.text).toBe(long);
    const data = normalizeTweet({...raw,text:"Useful https://t.co/other\nhttps://t.co/pic",mediaDetails:[{type:"photo",media_url_https:"https://pbs.twimg.com/media/photo.jpg",url:"https://t.co/pic",ext_alt_text:"A mountain"}]},id)!;
    expect(data.text).toBe("Useful https://t.co/other");
    expect(data.media[0]).toEqual({kind:"photo",image:"https://pbs.twimg.com/media/photo.jpg",video:null,alt:"A mountain"});
    expect(tweetSearchContent(data)).toContain("A mountain");
  });
  it("handles video posters and variants and rejects unsafe URLs", () => {
    const data = normalizeTweet({...raw,user:{...raw.user,profile_image_url_https:"https://evil.example/avatar.jpg"},mediaDetails:[{type:"video",media_url_https:"https://pbs.twimg.com/ext_tw_video_thumb/p.jpg",video_info:{variants:[{content_type:"application/x-mpegURL",url:"https://video.twimg.com/p.m3u8"},{content_type:"video/mp4",url:"https://evil.example/p.mp4",bitrate:99999},{content_type:"video/mp4",url:"https://video.twimg.com/low.mp4",bitrate:10},{content_type:"video/mp4",url:"https://video.twimg.com/high.mp4",bitrate:20}]}}]},id)!;
    expect(data.avatar).toBeNull();
    expect(data.media[0]?.video).toBe("https://video.twimg.com/high.mp4");
    expect(data.media[0]?.image).toBe("https://pbs.twimg.com/ext_tw_video_thumb/p.jpg");
  });
  it("retains a quoted post and indexes its text without nested engagement data", () => {
    const quoted = {...raw,id_str:"123",text:"Quoted text",user:{...raw.user,screen_name:"other"}};
    const data = normalizeTweet({...raw,quoted_tweet:quoted},id)!;
    expect(data.quote?.text).toBe("Quoted text");
    expect(tweetSearchContent(data)).toContain("@other\nQuoted text");
    expect(JSON.stringify(data)).not.toContain("favorite_count");
  });
});
