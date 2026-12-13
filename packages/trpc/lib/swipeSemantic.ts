import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { bookmarkAssets, bookmarks, swipeImageIntelligence } from "@karakeep/db/schema";
import { parseIntelligence } from "@karakeep/shared/swipe/intelligence";
import type { Matcher } from "@karakeep/shared/types/search";
import type { AuthedContext } from "../index";
import { getBookmarksConditionFromMatcher } from "./search";

const MAX_IMAGES = 1000;
const MAX_CACHE = 2000;
const DIM = 384;
const MIN_COSINE = 0.25;
const ROOT = "/opt/swipe-semantic";
const cache = new Map<string, Float32Array>();
let active = false;

// Prioritize the creative concept, not OCR boilerplate. OCR remains in FTS.
export function semanticProfile(value: unknown): string | null {
  try {
    const a = parseIntelligence(value);
    return [a.creative_insight, a.keywords.join(", "), a.description].filter(Boolean).join("\n").slice(0, 3500);
  } catch {
    return null;
  }
}

export function validateVector(raw: unknown): Float32Array {
  if (!Array.isArray(raw) || raw.length !== DIM || raw.some(v => typeof v !== "number" || !Number.isFinite(v))) {
    throw new Error("Invalid local embedding");
  }
  const v = Float32Array.from(raw);
  let norm = 0;
  for (const x of v) norm += x * x;
  if (Math.abs(norm - 1) > 0.002) throw new Error("Invalid local embedding norm");
  return v;
}

export function rankLocal(query: Float32Array, rows: { id: string; vector: Float32Array }[], limit: number) {
  return rows.map(({id, vector}) => {
    let cosine = 0;
    for (let i=0; i<DIM; i++) cosine += query[i]! * vector[i]!;
    return { id, score: cosine };
  }).filter(x => x.score >= MIN_COSINE).sort((a,b) => b.score-a.score || a.id.localeCompare(b.id)).slice(0,limit);
}

function encode(texts: string[]): Promise<Float32Array[]> {
  return new Promise((resolve, reject) => {
    const p = execFile(`${ROOT}/python/bin/python3.12`, [`${ROOT}/embed.py`], {
      timeout: 30000, killSignal: "SIGKILL", maxBuffer: 16*1024*1024,
      encoding: "utf8",
      env: { NODE_ENV: "production", PATH: "/usr/bin:/bin", PYTHONHOME: `${ROOT}/python`, LD_LIBRARY_PATH: `${ROOT}/python/lib`, PYTHONDONTWRITEBYTECODE: "1", OPENBLAS_NUM_THREADS: "1", OMP_NUM_THREADS: "1", TOKENIZERS_PARALLELISM: "false" },
    }, (err, stdout) => {
      if (err) { reject(new Error("Local encoder unavailable")); return; }
      try {
        const data: unknown = JSON.parse(stdout);
        if (!Array.isArray(data) || data.length !== texts.length) throw new Error("Wrong embedding count");
        resolve(data.map(validateVector));
      } catch (e) { reject(e); }
    });
    p.stdin?.on("error", () => {}); // Callback handles a failed child.
    p.stdin?.end(JSON.stringify(texts));
  });
}

export async function localImageSearch(ctx: AuthedContext, query: string, matcher: Matcher | null | undefined, limit: number) {
  if (!query.trim()) return { hits: [] };
  if (query.length > 1000) throw new Error("Semantic query too long");
  // One inference process at a time. Hybrid can fall back to FTS when busy.
  if (active) throw new Error("Local encoder busy");
  active = true;
  try {
    const condition = matcher ? await getBookmarksConditionFromMatcher(ctx, matcher) : undefined;
    const rows = await ctx.db.select({id: bookmarks.id, result: swipeImageIntelligence.result})
      .from(bookmarks)
      .innerJoin(bookmarkAssets, eq(bookmarkAssets.id, bookmarks.id))
      .innerJoin(swipeImageIntelligence, and(eq(swipeImageIntelligence.bookmarkId, bookmarks.id), eq(swipeImageIntelligence.assetId, bookmarkAssets.assetId)))
      .where(and(eq(bookmarks.userId, ctx.user.id), eq(bookmarkAssets.assetType, "image"), eq(swipeImageIntelligence.status, "success"), condition))
      .orderBy(bookmarks.id).limit(MAX_IMAGES+1);
    if (rows.length > MAX_IMAGES) throw new Error("Local semantic corpus limit reached");
    const docs = rows.flatMap(row => {
      const text = semanticProfile(row.result);
      return text ? [{id: row.id, text, key: createHash("sha256").update(ctx.user.id).update("\0").update(text).digest("hex")}] : [];
    });
    if (!docs.length) return { hits: [] };
    const missing = new Map<string,string>();
    for (const doc of docs) if (!cache.has(doc.key)) missing.set(doc.key, doc.text);
    const vectors = await encode([query, ...missing.values()]);
    let i = 1;
    for (const key of missing.keys()) cache.set(key, vectors[i++]!);
    // Read current vectors before evicting old cache entries.
    const hits = rankLocal(vectors[0]!, docs.map(d => ({id:d.id, vector:cache.get(d.key)!})), limit);
    while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
    return { hits };
  } finally { active = false; }
}
