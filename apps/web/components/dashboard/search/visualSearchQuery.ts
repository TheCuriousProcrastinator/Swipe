import { parseSearchQuery } from "@karakeep/shared/searchQueryParser";

import { tokenize } from "../lists/smartListBuilderQuery";

export type ContentFilter = "all" | "media" | "link" | "text";
export type QuickFilter = "is:fav" | "is:archived" | "has:notes";

export type VisualSearchAction =
  | { kind: "type"; value: ContentFilter }
  | { kind: "tag" | "collection"; value: string }
  | { kind: "flag"; value: QuickFilter }
  | { kind: "clear" };

type FilterTerm =
  | { kind: "type"; value: Exclude<ContentFilter, "all"> }
  | { kind: "tag" | "collection"; value: string }
  | { kind: "flag"; value: QuickFilter };

interface QueryTerm {
  raw: string;
  filter?: FilterTerm;
}

export interface VisualSearchState {
  terms: QueryTerm[];
  type: ContentFilter;
  tags: string[];
  collections: string[];
  flags: QuickFilter[];
}

const TYPES = ["media", "link", "text"] as const;
const FLAGS: QuickFilter[] = [
  "is:fav",
  "is:archived",
  "has:notes",
];

export function readVisualSearch(
  query: string,
): VisualSearchState | null {
  const trimmed = query.trim();

  // Quoted names may contain spaces and parentheses.
  // Outside quotes, groups and Boolean operators are kept in raw-query mode.
  const outsideQuotes = trimmed.replace(/"[^"]*"/g, "");

  if (/[()"]/.test(outsideQuotes)) return null;

  const rawTerms = tokenize(trimmed);

  if (rawTerms.some((term) => /^(and|or)$/i.test(term))) {
    return null;
  }

  if (
    trimmed &&
    parseSearchQuery(trimmed).result !== "full"
  ) {
    return null;
  }

  const state: VisualSearchState = {
    terms: [],
    type: "all",
    tags: [],
    collections: [],
    flags: [],
  };

  for (const raw of rawTerms) {
    const parsed = parseSearchQuery(raw);
    const matcher = parsed.matcher;
    let filter: FilterTerm | undefined;

    if (parsed.result !== "full") return null;

    const type = TYPES.find((type) => raw === `is:${type}`);

    if (type) {
      if (state.type !== "all" && state.type !== type) {
        return null;
      }

      state.type = type;
      filter = { kind: "type", value: type };
    } else if (FLAGS.includes(raw as QuickFilter)) {
      const flag = raw as QuickFilter;
      state.flags.push(flag);
      filter = { kind: "flag", value: flag };
    } else if (matcher?.type === "tagName") {
      if (matcher.inverse) return null;

      state.tags.push(matcher.tagName);
      filter = { kind: "tag", value: matcher.tagName };
    } else if (matcher?.type === "listName") {
      if (matcher.inverse) return null;

      state.collections.push(matcher.listName);
      filter = { kind: "collection", value: matcher.listName };
    } else if (
      /^[-!](is:(media|link|text|fav|archived|tagged)|has:notes)$/.test(raw)
    ) {
      return null;
    }

    state.terms.push({ raw, filter });
  }

  state.tags = [...new Set(state.tags)];
  state.collections = [...new Set(state.collections)];
  state.flags = [...new Set(state.flags)];

  return state;
}

export function updateVisualSearch(
  query: string,
  action: VisualSearchAction,
): string | null {
  const state = readVisualSearch(query);
  if (!state) return null;

  if (action.kind === "clear") {
    return state.terms
      .filter((term) => !term.filter)
      .map((term) => term.raw)
      .join(" ");
  }

  if (action.kind === "type") {
    const terms = state.terms
      .filter((term) => term.filter?.kind !== "type")
      .map((term) => term.raw);

    if (action.value !== "all") {
      terms.push(`is:${action.value}`);
    }

    return terms.join(" ");
  }

  const matches = (term: QueryTerm) =>
    term.filter?.kind === action.kind &&
    term.filter.value === action.value;

  const selected = state.terms.some(matches);

  const terms = state.terms
    .filter((term) => !matches(term))
    .map((term) => term.raw);

  if (!selected) {
    if (action.kind === "flag") {
      terms.push(action.value);
    } else {
      // The upstream parser supports quoted names, but not escaped quotes.
      // Reject those names rather than silently changing their meaning.
      if (!action.value.trim() || /["\r\n]/.test(action.value)) {
        return null;
      }

      const prefix = action.kind === "tag" ? "tag:" : "list:";
      terms.push(`${prefix}"${action.value}"`);
    }
  }

  return terms.join(" ");
}
