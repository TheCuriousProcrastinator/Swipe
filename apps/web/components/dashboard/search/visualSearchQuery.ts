import { parseSearchQuery } from "@karakeep/shared/searchQueryParser";
import { zBookmarkSourceSchema } from "@karakeep/shared/types/bookmarks";
import { tokenize } from "../lists/smartListBuilderQuery";

export type ContentFilter = "all" | "media" | "link" | "text" | "font" | "video";
export type StatusGroup = "tags" | "collections" | "notes" | "favorites" | "archive" | "links";
export type StatusValue = "any" | "yes" | "no";
const STATUS_FLAGS = {
  tags: "is:tagged", collections: "is:inlist", notes: "has:notes",
  favorites: "is:fav", archive: "is:archived", links: "is:broken",
} as const;
type PositiveFlag = typeof STATUS_FLAGS[StatusGroup];
export type QuickFilter = PositiveFlag | `-${PositiveFlag}`;
export const STATUS_LABELS: Record<StatusGroup, Record<StatusValue,string>> = {
  tags: { any: "Any tags", yes: "Tagged", no: "Untagged" },
  collections: { any: "Any collection", yes: "In a manual collection", no: "Uncollected" },
  notes: { any: "Any", yes: "With notes", no: "Without notes" },
  favorites: { any: "Any", yes: "Favorites", no: "Non-favorites" },
  archive: { any: "All", yes: "Archived", no: "Active" },
  links: { any: "Any", yes: "Broken links", no: "Working links" },
};
export type DateFilter = { age?: string; after?: string; before?: string };
export const DATE_PRESETS = [
  { value: "<7d", label: "Last 7 days" }, { value: "<30d", label: "Last 30 days" },
  { value: "<1y", label: "Last year" },
] as const;
const GROUPS = Object.keys(STATUS_FLAGS) as StatusGroup[];
const TYPES = ["media", "link", "text", "font", "video"] as const;
const flagGroup = (flag: string) => GROUPS.find(g => STATUS_FLAGS[g] === flag.replace(/^[-!]/, ""));
const namedGroup = (g: StatusGroup) => g === "tags" ? "tag" : g === "collections" ? "collection" : null;
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;

export type VisualSearchAction =
  | { kind: "type"; value: ContentFilter }
  | { kind: "tag" | "collection"; value: string }
  | { kind: "flag"; value: QuickFilter }
  | { kind: "status"; group: StatusGroup; value: StatusValue; preserveNames?: boolean }
  | { kind: "date"; value: DateFilter }
  | { kind: "source" | "url"; value: string }
  | { kind: "clear" };
type FilterTerm =
  | { kind: "type"; value: Exclude<ContentFilter,"all"> }
  | { kind: "tag" | "collection" | "source" | "url"; value: string }
  | { kind: "flag"; value: QuickFilter }
  | { kind: "date"; value: string };
interface QueryTerm { raw: string; filter?: FilterTerm }
export interface VisualSearchState {
  terms: QueryTerm[]; type: ContentFilter; tags: string[]; collections: string[];
  flags: QuickFilter[]; date: DateFilter; source: string; url: string;
}
export function statusValue(state: VisualSearchState, group: StatusGroup): StatusValue {
  return state.flags.includes(STATUS_FLAGS[group]) ? "yes" : state.flags.includes(`-${STATUS_FLAGS[group]}`) ? "no" : "any";
}
export function dateLabel(date: DateFilter): string {
  if (date.age) return DATE_PRESETS.find(p=>p.value===date.age)?.label ?? date.age;
  if (date.after && date.before) return date.after === date.before ? date.after : `${date.after} to ${date.before}`;
  return date.after ? `From ${date.after}` : date.before ? `Through ${date.before}` : "Any time";
}
export function readVisualSearch(query: string): VisualSearchState | null {
  const trimmed = query.trim();
  if (/[()"]/.test(trimmed.replace(/"[^"]*"/g, ""))) return null;
  const rawTerms = tokenize(trimmed);
  if (rawTerms.some(t=>/^(and|or)$/i.test(t)) || (trimmed && parseSearchQuery(trimmed).result !== "full")) return null;
  const state: VisualSearchState = { terms: [], type: "all", tags: [], collections: [], flags: [], date: {}, source: "", url: "" };
  for (const raw of rawTerms) {
    const parsed = parseSearchQuery(raw);
    if (parsed.result !== "full") return null;
    const matcher = parsed.matcher;
    let filter: FilterTerm | undefined;
    const type = TYPES.find(t=>raw === `is:${t}`);
    const group = flagGroup(raw);
    if (type) {
      if (state.type !== "all" && state.type !== type) return null;
      state.type = type; filter = {kind:"type",value:type};
    } else if (group) {
      const flag: QuickFilter = /^[-!]/.test(raw) ? `-${STATUS_FLAGS[group]}` : STATUS_FLAGS[group];
      if (!matcher || state.flags.some(f=>flagGroup(f)===group && f!==flag)) return null;
      state.flags.push(flag); filter={kind:"flag",value:flag};
    } else if (matcher?.type === "tagName" || matcher?.type === "listName") {
      if (matcher.inverse) return null;
      if (matcher.type === "tagName") { state.tags.push(matcher.tagName); filter={kind:"tag",value:matcher.tagName}; }
      else { state.collections.push(matcher.listName); filter={kind:"collection",value:matcher.listName}; }
    } else if (matcher?.type === "age") {
      if (state.date.age || state.date.after || state.date.before || !DATE_PRESETS.some(p=>raw===`age:${p.value}`)) return null;
      state.date.age=raw.slice(4); filter={kind:"date",value:raw};
    } else if (matcher?.type === "dateAfter" || matcher?.type === "dateBefore") {
      const key=matcher.type === "dateAfter" ? "after" : "before";
      const value=raw.slice(key.length+1);
      if (matcher.inverse || state.date.age || state.date[key] || !validDate(value)) return null;
      state.date[key]=value; filter={kind:"date",value:raw};
    } else if (matcher?.type === "source" && !matcher.inverse) {
      if (state.source && state.source!==matcher.source) return null;
      state.source=matcher.source; filter={kind:"source",value:matcher.source};
    } else if (matcher?.type === "url" && !matcher.inverse) {
      if (state.url && state.url!==matcher.url) return null;
      state.url=matcher.url; filter={kind:"url",value:matcher.url};
    } else if (/^[-!]is:(media|link|text|font|video)$/.test(raw) || (matcher?.type === "source" && matcher.inverse) || (matcher?.type === "url" && matcher.inverse)) return null;
    state.terms.push({raw,filter});
  }
  if (state.date.after && state.date.before && state.date.after>state.date.before) return null;
  // Explicitly typed combinations stay editable in raw mode instead of being silently changed.
  if ((state.tags.length && statusValue(state,"tags")==="no") || (state.collections.length && statusValue(state,"collections")==="no") || (statusValue(state,"links")!=="any" && state.type!=="all" && state.type!=="link")) return null;
  state.tags=[...new Set(state.tags)]; state.collections=[...new Set(state.collections)]; state.flags=[...new Set(state.flags)];
  return state;
}
export function updateVisualSearch(query: string, action: VisualSearchAction): string | null {
  const state=readVisualSearch(query);
  if (!state) return null;
  const omit=(predicate:(term:QueryTerm)=>boolean)=>state.terms.filter(t=>!predicate(t)).map(t=>t.raw);
  if (action.kind==="clear") return omit(t=>!!t.filter).join(" ");
  if (action.kind==="type") {
    const terms=omit(t=>t.filter?.kind==="type" || (action.value!=="all" && action.value!=="link" && t.filter?.kind==="flag" && flagGroup(t.filter.value)==="links"));
    if (action.value!=="all") terms.push(`is:${action.value}`);
    return terms.join(" ");
  }
  if (action.kind==="flag") {
    const group=flagGroup(action.value)!;
    return updateVisualSearch(query,{kind:"status",group,value:state.flags.includes(action.value)?"any":action.value.startsWith("-")?"no":"yes"});
  }
  if (action.kind==="status") {
    const group=action.group;
    const terms=omit(t=>(t.filter?.kind==="flag" && flagGroup(t.filter.value)===group) || (!action.preserveNames && t.filter?.kind===namedGroup(group)) || (group==="links" && action.value!=="any" && t.filter?.kind==="type"));
    if (action.value!=="any") {
      if (group==="links") terms.push("is:link");
      terms.push((action.value==="no"?"-":"")+STATUS_FLAGS[group]);
    }
    return terms.join(" ");
  }
  if (action.kind==="date") {
    const {age,after,before}=action.value;
    if ((age && (!DATE_PRESETS.some(p=>p.value===age) || after || before)) || (after && !validDate(after)) || (before && !validDate(before)) || (after && before && after>before)) return null;
    const terms=omit(t=>t.filter?.kind==="date");
    if(age) terms.push(`age:${age}`);
    if(after) terms.push(`after:${after}`);
    if(before) terms.push(`before:${before}`);
    return terms.join(" ");
  }
  if (action.kind==="source" || action.kind==="url") {
    const value=action.value.trim();
    if(value && (/["\r\n]/.test(value) || (action.kind==="source" && !zBookmarkSourceSchema.safeParse(value).success))) return null;
    const terms=omit(t=>t.filter?.kind===action.kind);
    if(value) terms.push(action.kind==="url"?`url:"${value}"`:`source:${value}`);
    return terms.join(" ");
  }
  const group=action.kind==="tag"?"tags":"collections";
  const matches=(t:QueryTerm)=>t.filter?.kind===action.kind && t.filter.value===action.value;
  const selected=state.terms.some(matches);
  const terms=omit(t=>matches(t) || (t.filter?.kind==="flag" && flagGroup(t.filter.value)===group));
  if (!selected) {
    if (!action.value.trim() || /["\r\n]/.test(action.value)) return null;
    terms.push(`${action.kind==="tag"?"tag":"list"}:"${action.value}"`);
  }
  return terms.join(" ");
}
