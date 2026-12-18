"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "@/lib/auth/client";
import useBulkActionsStore from "@/lib/bulkActions";
import { useClientConfig } from "@/lib/clientConfig";
import { cn } from "@/lib/utils";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Minus, Plus, Search, Tag, X } from "lucide-react";
import { toast } from "sonner";

import { useUpdateBookmarkTags } from "@karakeep/shared-react/hooks/bookmarks";
import { useTRPC } from "@karakeep/shared-react/trpc";
import type { ZBookmark } from "@karakeep/shared/types/bookmarks";
import { normalizeTagName } from "@karakeep/shared/utils/tag";
import { collectionTags, matchingTag, recentTags, tagCounts, tagTargets } from "./quickTags";
import type { QuickTag } from "./quickTags";

type Undo = { tag: QuickTag; ids: string[]; action: "add" | "remove" };
type Option = { tag: QuickTag; create?: boolean };

export default function QuickTagPicker({ bookmarkIds, onBusyChange }: {
  bookmarkIds: string[];
  onBusyChange?: (busy: boolean) => void;
}) {
  const api = useTRPC();
  const client = useQueryClient();
  const { data: session } = useSession();
  const owner = session?.user?.id;
  const demo = !!useClientConfig().demoMode;
  const [ids] = useState(() => [...new Set(bookmarkIds)]);
  const visible = useBulkActionsStore(state => state.visibleBookmarks);
  const collection = useBulkActionsStore(state => state.listContext);
  const [query,setQuery] = useState("");
  const [recent,setRecent] = useState<string[]>([]);
  const [active,setActive] = useState(-1);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState("");
  const [undo,setUndo] = useState<Undo | null>(null);
  const [optimistic,setOptimistic] = useState<{tag: QuickTag; action: "add" | "remove"; ids: string[]} | null>(null);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const rowRefs = useRef(new Map<number,HTMLButtonElement>());
  const recentKey = owner ? "swipe.quick-tags.recent." + owner : null;

  useLayoutEffect(() => {
    setRecent([]);
    if (!recentKey) return;
    try {
      const value: unknown = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
      if (Array.isArray(value)) setRecent(value.filter((id): id is string => typeof id === "string").slice(0,12));
    } catch { /* Storage is optional. */ }
  }, [recentKey]);

  const detail = useQueries({ queries: ids.map(bookmarkId =>
    api.bookmarks.getBookmark.queryOptions({bookmarkId},{staleTime:15000})) });
  const confirmed = detail.map(result => result.data).filter((b): b is ZBookmark => !!b);
  const targets = optimistic ? confirmed.map(b => {
    if (!optimistic.ids.includes(b.id)) return b;
    const tag = optimistic.tag;
    return {...b, tags: optimistic.action === "add"
      ? [...b.tags.filter(t => t.id !== tag.id), {...tag, attachedBy:"human" as const}]
      : b.tags.filter(t => t.id !== tag.id)};
  }) : confirmed;
  const catalog = useQuery(api.tags.list.queryOptions({sortBy:"name"},{staleTime:15000}));
  const tags = catalog.data?.tags ?? [];
  const usable = !!owner && !demo && ids.length > 0 && targets.length === ids.length &&
    targets.every(b => b.userId === owner) && !detail.some(r => r.isError) && !catalog.isError && !!catalog.data;
  const { mutateAsync } = useUpdateBookmarkTags({ retry: false });

  const remember = (id: string) => {
    const next = recentTags(recent,id);
    setRecent(next);
    if (recentKey) {
      try { localStorage.setItem(recentKey, JSON.stringify(next)); } catch { /* Optional. */ }
    }
  };

  async function change(tag: QuickTag, action: "add" | "remove", only?: string[]) {
    if (!usable || lock.current) return;
    lock.current = true; setBusy(true); onBusyChange?.(true);
    setStatus("Saving…");
    const preview = tagTargets(only ? confirmed.filter(b => only.includes(b.id)) : confirmed,tag,action);
    if (tag.id) setOptimistic({tag,action,ids:preview});
    const succeeded: string[] = [];
    let failed = 0;
    let resolved = tag;
    try {
      // Query the current state rather than overwriting a stale tag array.
      const fresh = await Promise.all(ids.map(bookmarkId => client.fetchQuery(
        api.bookmarks.getBookmark.queryOptions({bookmarkId},{staleTime:0}))));
      if (fresh.some(b => b.userId !== owner)) throw new Error("Ownership changed");
      const eligible = only ? fresh.filter(b => only.includes(b.id)) : fresh;
      // Re-resolve creation against current catalog to avoid case variants.
      if (!resolved.id) {
        const current = await client.fetchQuery(api.tags.list.queryOptions({sortBy:"name"},{staleTime:0}));
        resolved = matchingTag(current.tags, resolved.name) ?? resolved;
      }
      const planned = tagTargets(eligible,resolved,action);
      for (const bookmarkId of planned) {
        try {
          const result = await mutateAsync({
            bookmarkId,
            attach: action === "add" ? [resolved.id ? {tagId:resolved.id, attachedBy:"human"} : {tagName:resolved.name, attachedBy:"human"}] : [],
            detach: action === "remove" ? [{tagId:resolved.id}] : [],
          });
          const returnedId = action === "add" ? result.attached[0] : result.detached[0];
          if (!returnedId || (resolved.id && returnedId !== resolved.id)) throw new Error("Tag change unconfirmed");
          resolved = { ...resolved, id: returnedId };
          succeeded.push(bookmarkId);
          // Synchronize the exact detail cache for immediate picker feedback.
          client.setQueryData(api.bookmarks.getBookmark.queryKey({bookmarkId}), old => old ? {
            ...old, tags: action === "add"
              ? [...old.tags.filter(t => t.id !== resolved.id), {...resolved,attachedBy:"human" as const}]
              : old.tags.filter(t => t.id !== resolved.id),
          } : old);
        } catch { failed++; }
      }
      if (succeeded.length) {
        if (action === "add") remember(resolved.id);
        setUndo({tag:resolved,ids:succeeded,action:action === "add" ? "remove" : "add"});
      }
      if (!succeeded.length) setUndo(null);
      setStatus(failed ? `${succeeded.length} saved; ${failed} unconfirmed. Review before retrying.` :
        succeeded.length ? `${succeeded.length} updated` : "No changes needed");
      if (failed) toast.error(`${succeeded.length} saved; ${failed} unconfirmed. Review before retrying.`);
      if (!failed) { setQuery(""); setActive(-1); }
    } catch {
      setUndo(null);
      setStatus("Could not save. Refresh and review before retrying.");
      toast.error("Tag update could not be confirmed");
    } finally {
      await Promise.allSettled([
        client.invalidateQueries(api.bookmarks.getBookmark.pathFilter()),
        client.invalidateQueries(api.bookmarks.getBookmarks.pathFilter()),
        client.invalidateQueries(api.bookmarks.searchBookmarks.pathFilter()),
        client.invalidateQueries(api.tags.list.pathFilter()),
        client.invalidateQueries(api.tags.untaggedCount.pathFilter()),
        client.invalidateQueries(api.lists.stats.pathFilter()),
      ]);
      setOptimistic(null);
      lock.current=false; setBusy(false); onBusyChange?.(false);
      // Focus is restored after the input is enabled by the next render.
    }
  }

  const attached = [...new Map(targets.flatMap(b => b.tags).map(t => [t.id,t])).values()];
  const used = new Set(attached.map(t => t.id));
  const byId = new Map(tags.map(t => [t.id,t]));
  const recentOptions = recent.flatMap(id => {
    const tag=byId.get(id); return tag && !used.has(id) ? [tag] : [];
  }).slice(0,5);
  const excluded = new Set([...used,...recentOptions.map(t => t.id)]);
  const contextOptions = collection ? collectionTags(visible.filter(b => b.userId === owner),excluded)
    .flatMap(t => byId.get(t.id) ? [byId.get(t.id)!] : []).slice(0,5) : [];
  const remaining = tags.filter(t => !excluded.has(t.id) && !contextOptions.some(c => c.id === t.id) && ((t.numBookmarksByAttachedType.human ?? 0)>0 || t.numBookmarks===0))
    .sort((a,b)=>(b.numBookmarksByAttachedType.human ?? 0)-(a.numBookmarksByAttachedType.human ?? 0) || a.name.localeCompare(b.name)).slice(0,8);
  const normalized = normalizeTagName(query).trim();
  const searching = query.trim().length > 0;
  const exact = matchingTag(tags,normalized);
  const matches = tags.filter(t => t.name.toLowerCase().includes(normalized.toLowerCase()))
    .sort((a,b)=>Number(b.id===exact?.id)-Number(a.id===exact?.id)).slice(0,30);
  const groups: { label: string; options: Option[] }[] = searching
    ? [{label:"Matching tags",options:[...matches.map(tag => ({tag})),...(normalized && !matchingTag(tags,normalized) ? [{tag:{id:"",name:normalized},create:true}] : [])]}]
    : [
      {label:"Applied",options:attached.filter(tag => ids.length > 1 || tagCounts(targets,tag).legacy > 0).map(tag => ({tag}))},
      {label:"Recently used",options:recentOptions.map(tag => ({tag}))},
      {label:"In this collection",options:contextOptions.map(tag => ({tag}))},
      {label:"More tags",options:remaining.map(tag => ({tag}))},
    ];
  const options = groups.flatMap(group => group.options);
  const index = active < 0 || !options.length ? -1 : Math.min(active,options.length-1);
  useEffect(()=>{
    if (!busy && status && window.matchMedia("(pointer: fine)").matches) input.current?.focus();
  },[busy,status]);
  function choose(option: Option) {
    const counts = tagCounts(targets,option.tag);
    if (counts.missing) void change(option.tag,"add");
    else if (counts.manual) void change(option.tag,"remove");
  }

  return (
    <div className="space-y-2" data-swipe-quick-tag-picker onClick={e => e.stopPropagation()}
      onKeyDown={e => {
        // Prevent gallery navigation while using the editor.
        if (e.key !== "Escape") e.stopPropagation();
        if (e.target !== input.current || busy) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = Math.max(0,Math.min(options.length-1,index < 0 ? (e.key==="ArrowDown" ? 0 : options.length-1) : index+(e.key==="ArrowDown"?1:-1)));
          setActive(next); rowRefs.current.get(next)?.scrollIntoView({block:"nearest"});
        } else if (e.key === "Enter") {
          e.preventDefault(); if (usable && (options[index] ?? (searching ? options[0] : undefined))) choose((options[index] ?? options[0])!);
        }
      }}>
      <div className="flex items-center gap-2 rounded-md border px-2">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input ref={input} aria-label="Find or create a tag" value={query}
          placeholder="Find or create a tag…" className="h-9 w-full min-w-0 bg-transparent text-sm outline-none"
          onChange={e => {setQuery(e.target.value);setActive(-1);}} disabled={busy} />
        {undo && <button type="button" disabled={busy || !usable} className="shrink-0 text-xs font-medium text-foreground underline" onClick={()=>void change(undo.tag,undo.action,undo.ids)}>Undo</button>}
      </div>
      {usable && ids.length===1 && attached.some(tag=>tag.attachedBy==="human") && <div className="flex flex-wrap gap-1">
        {attached.filter(tag=>tag.attachedBy==="human").map(tag=><button type="button" key={tag.id} disabled={busy} title={"Remove "+tag.name} aria-label={"Remove "+tag.name} className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent px-2 py-1 text-xs hover:bg-accent/70 transition-colors duration-[120ms] motion-reduce:transition-none" onClick={()=>void change(tag,"remove")}><span className="truncate">{tag.name}</span><X className="size-3 shrink-0"/></button>)}
      </div>}
      {!usable ? <p className="text-sm text-muted-foreground">{detail.some(r=>r.isError) || catalog.isError ? "Could not load tags. Close and reopen." : demo || (owner && targets.some(b=>b.userId!==owner)) ? "Tags are read-only." : "Loading tags…"}</p> :
        <div className="max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain">
          {groups.filter(g=>g.options.length).map(group => (
            <section key={group.label}>
              <p className="px-1 py-1 text-xs text-muted-foreground">{group.label}</p>
              {group.options.map(option => {
                const counts = tagCounts(targets,option.tag);
                const selected = options[index] === option;
                return <div key={option.tag.id || "create"} className={cn("flex items-center rounded-md",selected && "bg-accent")}>
                  <button type="button" ref={node=>{const i=options.indexOf(option);if(node)rowRefs.current.set(i,node);else rowRefs.current.delete(i);}} disabled={busy || (!counts.missing && !counts.manual)}
                    aria-label={option.create ? "Create "+option.tag.name : (counts.missing ? "Add " : counts.manual ? "Remove " : "Historical ")+option.tag.name}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent transition-colors duration-[120ms] motion-reduce:transition-none"
                    onClick={() => choose(option)}>
                    <Tag className="size-3.5 shrink-0 text-muted-foreground" aria-hidden/>
                    <span className="flex-1 truncate">{option.create ? 'Create "'+option.tag.name+'"' : option.tag.name}</span>
                    {counts.legacy > 0 && <span className="text-xs text-muted-foreground">Legacy {counts.legacy}</span>}
                    {ids.length > 1 && counts.manual > 0 && <span className="text-xs text-muted-foreground">{counts.manual}/{ids.length}</span>}
                    {counts.manual === ids.length ? <Check className="size-4"/> : counts.manual > 0 ? <Minus className="size-4"/> : counts.missing > 0 ? <Plus className="size-4"/> : null}
                  </button>
                  {counts.manual > 0 && counts.missing > 0 && <button type="button" aria-label={"Remove "+option.tag.name+" from selected"} disabled={busy} className="p-2 hover:bg-accent" onClick={()=>void change(option.tag,"remove")}><X className="size-3.5"/></button>}
                </div>;
              })}
            </section>
          ))}
          {!options.length && <p className="px-2 py-2 text-sm text-muted-foreground">Type to create a tag.</p>}
        </div>}
      <span role="status" className="sr-only">{status}</span>
    </div>
  );
}
