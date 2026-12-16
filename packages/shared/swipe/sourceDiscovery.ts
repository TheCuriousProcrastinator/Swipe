export const SOURCE_MONTH_LIMIT = 900;
export const SOURCE_MAX_BYTES = 6 * 1024 * 1024;
export const sourceMonth = (date = new Date()) => date.toISOString().slice(0, 7);
export type SourceCandidate = { url: string; title: string; full: number; partial: number };
export type SourceEvidence = { labels: string[]; candidates: SourceCandidate[]; fullMatches: number; partialMatches: number };
export type SourceView = { enabled: boolean; used: number; limit: number; status: "ready" | "running" | "success" | "uncertain"; evidence: SourceEvidence | null };
function object(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string,unknown> : {}; }
function array(v: unknown): unknown[] { return Array.isArray(v) ? v : []; }
function text(v: unknown, n: number) { return typeof v === "string" ? v.trim().slice(0,n) : ""; }
export function sourceUrl(v: unknown): string | null {
  if(typeof v !== "string" || v.length > 2048) return null;
  try { const u = new URL(v); if(!["http:","https:"].includes(u.protocol) || u.username || u.password || !u.hostname.includes(".") || u.port || /^(?:\d+\.|\[|localhost\.)/.test(u.hostname) || /\.(?:local|internal|localhost|test|invalid)$/.test(u.hostname)) return null; return u.href; } catch {return null;}
}
export function parseSourceEvidence(value: unknown): SourceEvidence {
  const root=object(value), responses=array(root.responses);
  if(responses.length!==1) throw new Error("Unexpected Vision response");
  const response=object(responses[0]);
  if(response.error || !response.webDetection || typeof response.webDetection!=="object") throw new Error("Vision request unsuccessful");
  const web=object(response.webDetection);
  const unique=new Map<string,SourceCandidate>();
  for(const value of array(web.pagesWithMatchingImages).slice(0,50)) {
    const p=object(value), url=sourceUrl(p.url); if(!url)continue;
    const candidate={url,title:text(p.pageTitle,300)||new URL(url).hostname,full:Math.min(50,array(p.fullMatchingImages).length),partial:Math.min(50,array(p.partialMatchingImages).length)};
    const old=unique.get(url); if(!old || candidate.full>old.full || (candidate.full===old.full&&candidate.partial>old.partial)) unique.set(url,candidate);
  }
  // Full-image evidence first. Ranking does not establish authorship or originality.
  const candidates=[...unique.values()].sort((a,b)=>b.full-a.full||b.partial-a.partial).slice(0,20);
  return {labels:[...new Set(array(web.bestGuessLabels).slice(0,20).map(v=>text(object(v).label,120)).filter(Boolean))].slice(0,10),candidates,fullMatches:array(web.fullMatchingImages).length,partialMatches:array(web.partialMatchingImages).length};
}
