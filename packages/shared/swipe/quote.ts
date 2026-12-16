import { BookmarkTypes, type ZBookmark } from "../types/bookmarks";

/** Explicit presentation wins; keep the old quote-tag convention for legacy notes. */
export function isQuoteBookmark(bookmark: Pick<ZBookmark, "content" | "tags">): boolean {
  if (bookmark.content.type !== BookmarkTypes.TEXT) return false;
  if (bookmark.content.textKind != null) return bookmark.content.textKind === "quote";
  return bookmark.tags.some(tag => ["quote", "quotes"].includes(tag.name.trim().toLowerCase())) || legacyQuotation(bookmark.content.text) !== null;
}


/** Suppress one unambiguous enclosing pair for editorial display only.
 * Keep punctuation in the saved note and avoid joining separate quotations.
 */
export function quoteDisplayText(text: string): string {
  const trimmed = text.trim();
  const pairs: Record<string, string> = {
    "\u201c": "\u201d",
    "\u00ab": "\u00bb",
    "\u201e": "\u201c",
    '"': '"',
  };
  const opening = trimmed[0];
  const closing = pairs[opening];
  if (!closing || trimmed.length < 3 || !trimmed.endsWith(closing)) return text;
  const inner = trimmed.slice(1, -1);
  if (!inner.trim()) return text;
  if (opening === closing) {
    // Be conservative with ambiguous straight quotes or escaped punctuation.
    if (inner.includes(opening) || inner.endsWith("\\")) return text;
  } else {
    let depth = 1;
    for (const char of inner) {
      if (char === opening) depth++;
      if (char === closing && --depth === 0) return text;
    }
    if (depth !== 1) return text;
  }
  return inner;
}


/** A deliberately narrow legacy syntax, not a guess about authorship.
 * The entire note must be one balanced, sentence-like quotation, optionally
 * followed by a short name-shaped attribution. Never modify the saved text.
 */
export function legacyQuotation(text: unknown): { text: string; author: string | null } | null {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  const pairs: Record<string, string> = {
    "\u201c": "\u201d", "\u00ab": "\u00bb", "\u201e": "\u201c", '"': '"',
  };
  const opening = trimmed[0];
  const closing = pairs[opening];
  if (!closing) return null;
  let depth = 1;
  let end = -1;
  for (let i = 1; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (opening !== closing && ch === opening) depth++;
    if (ch === closing && --depth === 0) { end = i; break; }
  }
  if (end < 0) return null;
  const wrapped = trimmed.slice(0, end + 1);
  const body = quoteDisplayText(wrapped);
  if (body === wrapped || (body.match(/[\p{L}\p{N}]+/gu) ?? []).length < 3) return null;
  // Require sentence punctuation to avoid classifying quoted labels or titles.
  if (!/[.!?\u2026\u3002\uff01\uff1f]$/.test(body.trimEnd())) return null;
  const tail = trimmed.slice(end + 1);
  if (!tail.trim()) return { text: body, author: null };
  // Only a name-shaped suffix on one line (or immediately after a line break).
  // No free-form prose, URLs, markdown, or trailing commentary.
  if (!/^[\s\-\u2013\u2014]/.test(tail)) return null;
  const author = tail.trim().replace(/^[-\u2013\u2014]\s*/, "");
  if (author.length > 100 || /[\r\n\t]/.test(author)) return null;
  const names = author.split(/ +/);
  if (names.length < 2 || names.length > 4 || !names.every(name => /^\p{Lu}[\p{L}\p{M}]*(?:[.'\u2019-][\p{L}\p{M}]+)*\.?$/u.test(name))) return null;
  return { text: body, author };
}

/** Presentation only: explicit attribution takes priority over inline attribution. */
export function quotePresentation(text: string, author?: string | null) {
  const legacy = legacyQuotation(text);
  return { text: legacy?.text ?? quoteDisplayText(text), author: author?.trim() || legacy?.author || null };
}
