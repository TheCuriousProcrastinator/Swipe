import { open } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { instagramCode, SOCIAL_FILE_LIMIT, SOCIAL_MAX_SLIDES, SOCIAL_POST_LIMIT, type SocialMedia } from "@karakeep/shared/swipe/socialArchive";

const API = "https://api.apify.com";
const ACTOR = "instagram-data-api~instagram-video-downloader";
const exec = promisify(execFile);
export class ArchiveError extends Error {}
type Obj = Record<string, unknown>;
function object(v: unknown): Obj { if (typeof v !== "object" || v === null || Array.isArray(v)) throw new ArchiveError("Invalid provider response"); return v as Obj; }
export function identifier(v: unknown): string { if (typeof v !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v)) throw new ArchiveError("Invalid provider identifier"); return v; }
export function storedMediaUrl(input: unknown, store: string): string {
  if (typeof input !== "string") throw new ArchiveError("Missing stored media");
  const u = new URL(input);
  const prefix = `/v2/key-value-stores/${identifier(store)}/records/`;
  if (u.origin !== API || u.username || u.password || u.hash || !u.pathname.startsWith(prefix)) throw new ArchiveError("Unexpected storage URL");
  const key = decodeURIComponent(u.pathname.slice(prefix.length));
  if (!/^[A-Za-z0-9_.!()' -]{1,256}$/.test(key) || key === "." || key === "..") throw new ArchiveError("Invalid storage record key");
  return API + prefix + encodeURIComponent(key);
}
export function planMedia(rows: unknown, url: string, store: string) {
  if (!Array.isArray(rows)) throw new ArchiveError("Invalid dataset");
  const code = instagramCode(url);
  if (!code) throw new ArchiveError("Invalid post URL");
  const matching = rows.filter(r => r && typeof r === "object" && (r.shortCode === code || [r.url, r.input, r.postUrl].some(v => typeof v === "string" && instagramCode(v) === code)));
  if (matching.length !== 1) throw new ArchiveError("Expected exactly one post record");
  const row = object(matching[0]);
  if (row.error || row.mediaStoreError) throw new ArchiveError("Provider could not archive post");
  let urls: string[];
  if (row.type === "carousel") {
    if (!Array.isArray(row.slides) || row.slides.length < 2 || row.slides.length > SOCIAL_MAX_SLIDES || row.slidesCount !== row.slides.length) throw new ArchiveError("Incomplete carousel");
    urls = row.slides.map(s => { const slide = object(s); if (slide.error || slide.mediaStoreError) throw new ArchiveError("Incomplete carousel slide"); return storedMediaUrl(slide.storedUrl, store); });
  } else {
    if (row.type !== "photo" && row.type !== "reel" && row.type !== "video") throw new ArchiveError("Unsupported provider post type");
    if (row.slidesCount != null && row.slidesCount !== 0 && row.slidesCount !== 1) throw new ArchiveError("Missing carousel slides");
    urls = [storedMediaUrl(row.mediaStoredUrl, store)];
  }
  if (new Set(urls).size !== urls.length) throw new ArchiveError("Duplicate slide URLs");
  const bounded = (x: unknown, n: number) => typeof x === "string" ? x.slice(0,n) : null;
  return { urls, type: row.type, creator: bounded(row.ownerUsername, 200), caption: bounded(row.caption, 20000), publishedAt: typeof row.takenAt === "number" && Number.isFinite(row.takenAt) ? String(row.takenAt) : bounded(row.takenAt, 100) };
}
export function settledMicros(run: unknown, media: Pick<SocialMedia,"mime">[]): number | null {
  const r = object(run), e = r.chargedEventCounts;
  if (!e || typeof e !== "object" || !media.length || r.status !== "SUCCEEDED") return null;
  const counts = e as Obj;
  const video = media.filter(m => m.mime === "video/mp4").length;
  const image = media.length - video;
  // Wait for all expected billing events. Uncertain charges retain the full reservation.
  if (counts["apify-actor-start"] !== 1 || counts["download-post"] !== 1 || (counts["saved-video"]??0) !== video || (counts["saved-image"]??0) !== image) return null;
  if (typeof r.usageTotalUsd !== "number" || !Number.isFinite(r.usageTotalUsd) || r.usageTotalUsd < 0) return null;
  const known = 500 + 2050 + video * 3100 + image * 1000;
  const accounted=r.accountedChargedEventCounts;
  if(accounted!==null&&accounted!==undefined){
    if(typeof accounted!=="object"||Array.isArray(accounted))return null;
    const a=accounted as Obj;
    if(Object.keys({...counts,...a}).some(key=>(counts[key]??0)!==(a[key]??0)))return null;
  }
  const reported = Math.ceil(r.usageTotalUsd * 1_000_000 - 1e-7);
  if (!Number.isSafeInteger(reported)||reported < known - 1) return null;
  // Never cap the recorded cost: an unexpectedly high charge must reduce available budget.
  return reported;
}
async function request(url: string, token: string, signal: AbortSignal, method = "GET", body?: unknown) {
  const target = new URL(url);
  if (target.origin !== API || target.username || target.password || target.hash) throw new ArchiveError("Unexpected API host");
  const resp = await fetch(target, { method, redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(method === "GET" ? 90_000 : 30_000)]), headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : {"Content-Type":"application/json"}) }, ...(body === undefined ? {} : {body:JSON.stringify(body)}) });
  if (!resp.ok) { await resp.body?.cancel().catch(()=>{}); throw new ArchiveError(`Apify HTTP ${resp.status}`); }
  return resp;
}
async function jsonRequest(path: string, token: string, signal: AbortSignal, method = "GET", body?: unknown): Promise<unknown> {
  const res = await request(API+path, token, signal, method, body);
  if (!res.body) throw new ArchiveError("Empty API response");
  const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let bytes = 0;
  try {
    while (true) { const {done,value} = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > 4*1024*1024) throw new ArchiveError("API response too large"); chunks.push(value); }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally { await reader.cancel().catch(()=>{}); }
}
export async function startRun(url: string, token: string, signal: AbortSignal) {
  return object(object(await jsonRequest(`/v2/actors/${ACTOR}/runs?maxTotalChargeUsd=0.10&timeout=180&waitForFinish=0`,token,signal,"POST",{urls:[url],saveFiles:true,downloadCover:false,downloadAudio:false,maxFileSizeMb:100})).data);
}
export async function getRun(id: string, token: string, signal: AbortSignal) {
  const run = object(object(await jsonRequest(`/v2/actor-runs/${identifier(id)}`,token,signal)).data);
  if (run.id !== id) throw new ArchiveError("Run identity mismatch"); return run;
}
export async function awaitRun(id: string, token: string, signal: AbortSignal) {
  const deadline = Date.now() + 240_000;
  for (;;) {
    const run = await getRun(id,token,signal);
    if (run.status === "SUCCEEDED") return run;
    if (!["READY","RUNNING","TIMING-OUT","ABORTING"].includes(String(run.status))) throw new ArchiveError("Provider run did not succeed");
    if (Date.now() >= deadline) throw new ArchiveError("Provider run deadline exceeded");
    await delay(4000,undefined,{signal});
  }
}
export async function getMediaPlan(run: Obj, url: string, token: string, signal: AbortSignal) {
  const rows = await jsonRequest(`/v2/datasets/${identifier(run.defaultDatasetId)}/items?format=json&limit=25`,token,signal);
  return planMedia(rows,url,identifier(run.defaultKeyValueStoreId));
}
export function mediaSignature(header: Uint8Array): {mime: SocialMedia["mime"]; format: string; ext: string} {
  const h = Buffer.from(header);
  if (h.length >= 3 && h[0]===255 && h[1]===216 && h[2]===255) return {mime:"image/jpeg",format:"jpeg_pipe",ext:"jpg"};
  if (h.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return {mime:"image/png",format:"png_pipe",ext:"png"};
  if (h.toString("ascii",0,4)==="RIFF" && h.toString("ascii",8,12)==="WEBP") return {mime:"image/webp",format:"webp_pipe",ext:"webp"};
  if (h.length >= 12 && h.toString("ascii",4,8)==="ftyp") return {mime:"video/mp4",format:"mov",ext:"mp4"};
  throw new ArchiveError("Unsupported media signature");
}
export async function downloadMedia(url:string, token:string, path:string, remaining:number, signal:AbortSignal): Promise<Omit<SocialMedia,"assetId"> & {ext:string}> {
  const limit = Math.min(SOCIAL_FILE_LIMIT,SOCIAL_POST_LIMIT,remaining);
  if (limit <= 0) throw new ArchiveError("Post size limit reached");
  const res = await request(url,token,signal);
  const type = res.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const length = res.headers.get("content-length");
  if (!res.body || !type || (!type.startsWith("image/") && !type.startsWith("video/") && type !== "application/octet-stream") || (length !== null && (!/^\d+$/.test(length) || Number(length)>limit))) { await res.body?.cancel().catch(()=>{}); throw new ArchiveError("Media type or size rejected"); }
  const reader = res.body.getReader();
  let bytes = 0;
  try {
    const f = await open(path,"wx",0o600);
    try {
      for (;;) { const {done,value} = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes>limit) throw new ArchiveError("Media size exceeded"); let off=0; while(off<value.byteLength){const {bytesWritten}=await f.write(value,off,value.byteLength-off);if(!bytesWritten)throw new ArchiveError("Short file write");off+=bytesWritten;} }
    } finally { await f.close(); }
  } finally { await reader.cancel().catch(()=>{}); }
  if (!bytes || (length !== null && Number(length)!==bytes)) throw new ArchiveError("Empty or truncated media");
  const f=await open(path,"r"); const header=Buffer.alloc(16); let n=0; try {n=(await f.read(header,0,16,0)).bytesRead;} finally {await f.close();}
  const spec=mediaSignature(header.subarray(0,n));
  if (type !== "application/octet-stream" && type !== spec.mime) throw new ArchiveError("Media MIME mismatch");
  // Force the recognized demuxer, disallow external protocols, bound probe time/output.
  const {stdout}=await exec("ffprobe",["-v","error","-protocol_whitelist","file","-f",spec.format,"-show_streams","-of","json",path],{timeout:15000,maxBuffer:256*1024,signal});
  const streams=object(JSON.parse(stdout)).streams;
  if (!Array.isArray(streams)) throw new ArchiveError("Missing media streams");
  const video=streams.find(s=>s?.codec_type==="video" && !s?.disposition?.attached_pic);
  if (!video || !Number.isSafeInteger(video.width) || !Number.isSafeInteger(video.height) || video.width<1 || video.height<1 || video.width*video.height>64_000_000) throw new ArchiveError("Invalid media dimensions");
  if (spec.mime === "video/mp4" && video.codec_name !== "h264") throw new ArchiveError("Unsupported video codec");
  return {mime:spec.mime,width:video.width,height:video.height,audio:spec.mime==="video/mp4" && streams.some(s=>s?.codec_type==="audio"),bytes,ext:spec.ext};
}
