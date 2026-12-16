import { instagramPostUrl } from "./socialArchive";

type InstagramArchive = { url: string; status: string; creator: string | null; caption: string | null };
type InstagramLink = { url: string; title?: string | null; description?: string | null; author?: string | null };
const flat = (value: string) => value.replace(/\s+/g, " ").trim();
const withoutCount = (value: string) => flat(value).replace(/^\(\d+\+?\)\s*/, "");
const username = (value?: string | null) => /^@?[A-Za-z0-9._]{1,30}$/.test(value?.trim() ?? "") ? value!.trim().replace(/^@/, "") : null;
const pageCaption = (title: string) => /^(.*?)\s+on Instagram:\s*["“]([\s\S]*?)["”](?:\s*[|/]\s*Instagram)?$/i.exec(withoutCount(title));
const descriptionCaption = (description: string) => /^\s*[\d.,KMB]+\s+likes?,\s*[\d.,KMB]+\s+comments?\s*[-–]\s*@?([A-Za-z0-9._]{1,30})\s+on\s+[^:]+:\s*["“]([\s\S]*?)["”]\s*$/i.exec(description);
const generic = (title: string) => /^(?:Instagram(?:\s*[|/]\s*Instagram)?|Instagram (?:post|reel|video)|Log in[\s|·/-]*Instagram)$/i.test(withoutCount(title));

/** Derive a title without network requests or modifying archived or user data. */
export function instagramAutomaticTitle(link: InstagramLink, archive?: InstagramArchive | null): string | null {
  const url = instagramPostUrl(link.url);
  if (!url) return null;
  const valid = archive && instagramPostUrl(archive.url) === url && ["archived", "partial"].includes(archive.status) ? archive : null;
  const page = pageCaption(link.title ?? "");
  const desc = descriptionCaption(link.description ?? "");
  const caption = [valid?.caption, desc?.[2], page?.[2]].map(v => flat(v ?? "")).find(Boolean);
  if (caption) {
    const chars = Array.from(caption);
    return chars.length > 120 ? `${chars.slice(0, 120).join("").trimEnd()}…` : caption;
  }
  const creator = username(valid?.creator) ?? username(desc?.[1]) ?? username(link.author) ?? username(page?.[1]);
  const type = url.includes("/reel/") ? "reel" : url.includes("/tv/") ? "video" : "post";
  return creator ? `Instagram ${type} by @${creator}` : `Instagram ${type}`;
}

/** A distinct custom title takes precedence; copied browser titles do not. */
export function instagramDisplayTitle(automatic: string, saved?: string | null, page?: string | null): string {
  const custom = saved?.trim();
  if (custom && !(page && withoutCount(custom) === withoutCount(page)) && !generic(custom) && !pageCaption(custom)) return custom;
  return automatic;
}
