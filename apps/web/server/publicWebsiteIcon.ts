import { Resolver } from "node:dns/promises";
import { publicIconDomain } from "@/components/dashboard/bookmarks/publicIconDomain";

const MAX_BYTES = 128 * 1024;
const DAY = 86400000;
const cache = new Map<string, { expires: number; png: Uint8Array<ArrayBuffer> | null }>();
const pending = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>();
let tail: Promise<unknown> = Promise.resolve();
let nextStart = 0;

// Conservative IPv4-only public DNS check; fail closed for ambiguous/private
// domains. The actual HTTP connection is exclusively to the fixed icon service.
export function isPublicIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return false;
  const [a,b,c] = parts;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

async function publicDns(domain: string): Promise<boolean> {
  try {
    const resolver = new Resolver({ timeout: 2000, tries: 1 });
    const ips = await resolver.resolve4(domain);
    return ips.length > 0 && ips.every(isPublicIPv4);
  } catch { return false; }
}

export async function fetchPublicIcon(domain: string, fetcher: typeof fetch = fetch): Promise<Uint8Array<ArrayBuffer> | null> {
  if (publicIconDomain(`https://${domain}/`) !== domain) return null;
  try {
    const response = await fetcher(`https://icon.horse/icon/${domain}/128?fallback=404`, {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { Accept: "image/png" },
    });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "image/png" ||
      response.headers.get("x-icon-fallback") !== "false" || response.headers.get("x-icon-stand-in") === "true" ||
      !response.body || Number(response.headers.get("content-length")) > MAX_BYTES) {
      await response.body?.cancel(); return null;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); return null; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const png = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { png.set(chunk, offset); offset += chunk.byteLength; }
    if (size < 45 || ![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((n,i) => png[i] === n)) return null;
    const view = new DataView(png.buffer);
    const w = view.getUint32(16), h = view.getUint32(20);
    if (w < 16 || h < 16 || w > 256 || h > 256) return null;
    return png;
  } catch { return null; }
}

export function getPublicIcon(raw: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const domain = publicIconDomain(raw);
  if (!domain || process.env.SWIPE_PUBLIC_WEBSITE_ICONS === "false") return Promise.resolve(null);
  const hit = cache.get(domain);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.png);
  const existing = pending.get(domain);
  if (existing) return existing;
  if (pending.size >= 8) return Promise.resolve(null);
  const work = tail.catch(() => {}).then(async () => {
    if (!(await publicDns(domain))) return null;
    const delay = Math.max(0, nextStart - Date.now());
    if (delay) await new Promise((r) => setTimeout(r, delay));
    nextStart = Date.now() + 2000;
    return fetchPublicIcon(domain);
  }).then((png) => {
    cache.delete(domain);
    cache.set(domain, { png, expires: Date.now() + (png ? 7 : 1) * DAY });
    while (cache.size > 128) cache.delete(cache.keys().next().value!);
    return png;
  }).finally(() => pending.delete(domain));
  pending.set(domain, work);
  tail = work;
  return work;
}
