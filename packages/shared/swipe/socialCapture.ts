import { instagramPostUrl } from "./socialArchive";

export function youtubeVideoId(input: string): string | null {
  try {
    const u = new URL(input);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password || u.port) return null;
    const id = u.hostname === "youtu.be" ? u.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1] :
      ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(u.hostname) ?
      (u.pathname === "/watch" ? u.searchParams.get("v") : u.pathname.match(/^\/(?:shorts|embed|v|live)\/([A-Za-z0-9_-]{11})\/?$/)?.[1]) : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
export function socialCapturePlatform(input: string): "instagram" | "youtube" | null {
  return instagramPostUrl(input) ? "instagram" : youtubeVideoId(input) ? "youtube" : null;
}
export function socialIdentity(input: string): string | null {
  const ig = instagramPostUrl(input);
  if (ig) return "instagram:" + ig.split("/").at(-2);
  const yt = youtubeVideoId(input);
  return yt ? "youtube:" + yt : null;
}
export function instagramCaptureTitle(url: string, creator?: string | null, type?: string, description?: string | null): string {
  const kind = type === "carousel" ? "Carousel" : type === "photo" ? "Photo" : type === "video" || (!type && url.includes("/tv/")) ? "Video" : type === "reel" || (!type && /\/reels?\//.test(url)) ? "Reel" : "Post";
  const valid = (value?: string | null) => {
    const name = value?.trim().replace(/^@/, "");
    return name && /^[A-Za-z0-9_.]{1,30}$/.test(name) && !/^instagram$/i.test(name) ? name : undefined;
  };
  const username = valid(new URL(url).pathname.match(/^\/([A-Za-z0-9_.]{1,30})\/(?:p|reels?|tv)\//)?.[1]) || valid(description?.match(/(?:^|\s)[–—-]\s+@?([A-Za-z0-9_.]{1,30})\s+on\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}:/)?.[1]) || valid(creator);
  return username && /^[A-Za-z0-9_.]{1,30}$/.test(username) ? `${kind} by @${username}` : kind;
}
export function isSocialPageAsset(type: string): boolean {
  return ["linkScreenshot", "linkPdf", "linkHtmlContent", "linkFullPageArchive", "linkPrecrawledArchive"].includes(type);
}
