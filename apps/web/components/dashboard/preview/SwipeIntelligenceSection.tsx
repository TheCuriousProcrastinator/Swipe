"use client";

import { useState } from "react";
import { intelligenceStatus } from "./intelligenceStatus";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Check, Copy, Pencil, ChevronRight, Sparkles } from "lucide-react";
import SidebarSectionHeading from "@/components/shared/sidebar/SidebarSectionHeading";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SourceDiscoverySection } from "./SourceDiscoverySection";
import { allowanceWaitReason } from "@karakeep/shared/swipe/allowanceWaitReason";
import { toast } from "@/components/ui/sonner";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { useUpdateBookmarkTags } from "@karakeep/shared-react/hooks/bookmarks";
import type { ZBookmark } from "@karakeep/shared/types/bookmarks";

export function SwipeIntelligenceSection({ bookmark, assetId }: { bookmark: ZBookmark; assetId: string }) {
  const api=useTRPC();
  const input={bookmarkId:bookmark.id,assetId};
  const query=useQuery(api.swipeIntelligence.get.queryOptions(input,{
    refetchInterval:q=>["pending","running"].includes(q.state.data?.analysis?.status??"")?5000:false,
  }));
  const [draft,setDraft]=useState<{text:string;updatedAt:Date}|null>(null);
  const [copied,setCopied]=useState<string|null>(null);
  const [showDescription,setShowDescription]=useState(false);
  const update=useMutation(api.swipeIntelligence.updateKeywords.mutationOptions({
    onSuccess:()=>{setDraft(null);void query.refetch();},
    onError:()=>{toast({title:"Could not save keywords. Refresh and try again.",variant:"destructive"});void query.refetch();},
  }));
  const request=useMutation(api.swipeIntelligence.requestAnalysis.mutationOptions({
    onSuccess:()=>{toast({title:"Image queued for analysis"});void query.refetch();},
    onError:()=>{toast({title:"Could not queue image. Refresh and try again.",variant:"destructive"});void query.refetch();},
  }));
  const promote=useUpdateBookmarkTags({
    onSuccess:()=>toast({title:"Tag added"}),
    onError:()=>toast({title:"Could not add tag",variant:"destructive"}),
  });
  const copy=async(hex:string)=>{
    try {await navigator.clipboard.writeText(hex);setCopied(hex);toast({title:`Copied ${hex}`});}
    catch {toast({title:"Could not copy color",variant:"destructive"});}
  };
  const data=query.data;
  const ai=data?.analysis;
  const allowance=useQuery(api.swipeIntelligence.allowanceSettings.queryOptions(undefined,{
    enabled:ai?.status==="pending",refetchInterval:ai?.status==="pending"?5000:false,
  }));
  const queuedReason=ai?.status==="pending"&&!ai.manualRequested&&allowance.data?.automaticEnabled===false
    ? "Automatic analysis is disabled. Enable it in Intelligence settings or request this image explicitly."
    : allowanceWaitReason(allowance.data);
  const result=ai?.result;
  const status = intelligenceStatus(ai?.status, !!result, !!ai?.manualRequested, allowance.data?.automaticEnabled, !!allowanceWaitReason(allowance.data));
  const lines=draft?.text.split("\n").map(x=>x.trim()).filter(Boolean)??[];
  const valid=lines.length<=15&&lines.every(x=>x.length<=100);
  const existing=new Set(bookmark.tags.map(x=>x.name.trim().toLowerCase()));
  return (
    <section className="flex flex-col gap-3 text-sm" aria-label="Image intelligence">
      <Separator />
      {query.isPending ? <p className="text-xs text-muted-foreground">Loading intelligence…</p> : query.isError ? (
        <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Intelligence unavailable</span><Button type="button" variant="ghost" size="sm" onClick={()=>void query.refetch()}>Retry</Button></div>
      ) : <>
        <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2">
          <SidebarSectionHeading>Palette</SidebarSectionHeading>
          {data?.palette?.length ? <div className="relative isolate flex w-fit max-w-full items-center overflow-hidden rounded-md after:pointer-events-none after:absolute after:inset-0 after:rounded-md after:ring-1 after:ring-inset after:ring-black/10 dark:after:ring-white/20">
            {data.palette.map(({hex,proportion})=><button key={hex} type="button" onClick={()=>void copy(hex)}
              className="group relative flex h-7 w-7 min-w-0 shrink items-center justify-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:h-9 max-sm:w-9 [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9"
              aria-label={`Copy ${hex}, ${Math.round(proportion*100)} percent`} title={`${hex} · ${Math.round(proportion*100)}% · Copy`}>
              <span className="relative size-full" style={{backgroundColor:hex}}>
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"><span className="rounded bg-background/85 p-1">{copied===hex?<Check className="size-3"/>:<Copy className="size-3"/>}</span></span>
              </span>
            </button>)}
          </div> : <p className="text-xs text-muted-foreground">{data?.palette ? "No opaque colors found." : "Palette not extracted yet."}</p>}
        </div>
        <details open className="group/intelligence min-w-0" aria-label="AI intelligence">
          <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden max-sm:min-h-11 [@media(pointer:coarse)]:min-h-11">
            <Sparkles className="size-3.5 shrink-0" aria-hidden="true"/>
            <span className="text-sm font-semibold text-foreground">Intelligence</span>
            <span className="ml-auto text-right">{status}</span>
            <ChevronRight className="size-3.5 shrink-0 transition-transform group-open/intelligence:rotate-90" aria-hidden="true"/>
          </summary>
          <div className="mt-2 flex flex-col gap-3">
        {result && ai ? <>
          <div className="space-y-1.5"><p className={`break-words leading-relaxed ${showDescription ? "" : "line-clamp-3"}`}>{result.description}</p>{result.description.length > 120 && <button type="button" className="text-xs text-muted-foreground hover:text-foreground" aria-expanded={showDescription} onClick={()=>setShowDescription(v=>!v)}>{showDescription?"Show less":"Show more"}</button>}</div>
          {result.creative_insight&&<div className="space-y-1.5 pt-1"><h3 className="text-sm font-medium text-foreground">Creative insight</h3><p className="break-words leading-relaxed">{result.creative_insight}</p></div>}
          <details className="group/keywords"><summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground [&::-webkit-details-marker]:hidden">AI keywords<span className="ml-auto">{result.keywords.length}</span><ChevronRight className="size-3.5 group-open/keywords:rotate-90"/></summary><div className="space-y-2 pt-2">
            <div className="flex items-center justify-end gap-2">
              {!draft&&<Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={()=>setDraft({text:result.keywords.join("\n"),updatedAt:ai.updatedAt})}><Pencil className="size-3"/>Edit</Button>}
            </div>
            {draft ? <div className="space-y-2">
              <label className="block text-xs text-muted-foreground" htmlFor={`keywords-${bookmark.id}`}>One keyword per line, up to 15.</label>
              <textarea id={`keywords-${bookmark.id}`} rows={5} maxLength={1600} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})} disabled={update.isPending} className="w-full resize-y rounded-md border bg-background p-2 text-sm"/>
              <div className="flex items-center justify-end gap-2"><span className="mr-auto text-xs text-muted-foreground">{lines.length}/15</span><Button type="button" size="sm" variant="ghost" disabled={update.isPending} onClick={()=>setDraft(null)}>Cancel</Button><Button type="button" size="sm" disabled={!valid||update.isPending} onClick={()=>update.mutate({...input,updatedAt:draft.updatedAt,keywords:lines})}>Save</Button></div>
            </div> : <div className="flex flex-wrap gap-1.5">
              {result.keywords.map(keyword=><span key={keyword} className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted/50 py-0.5 pl-2 pr-1 text-xs"><span className="break-all">{keyword}</span><button type="button" disabled={promote.isPending||existing.has(keyword.toLowerCase())} className="rounded p-1 hover:bg-background disabled:opacity-50" aria-label={`Add ${keyword} as a personal tag`} title={existing.has(keyword.toLowerCase())?"Already a tag":"Add as personal tag"} onClick={()=>promote.mutate({bookmarkId:bookmark.id,attach:[{tagName:keyword}],detach:[]})}>{existing.has(keyword.toLowerCase())?<Check className="size-3"/>:<Plus className="size-3"/>}</button></span>)}
              {!result.keywords.length&&<span className="text-xs text-muted-foreground">No keywords.</span>}
            </div>}
            <p className="text-xs text-muted-foreground">Keywords are separate from your personal tags.</p>
          </div></details>
          {result.visible_text&&<details className="group/recognized"><summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden max-sm:min-h-11 [@media(pointer:coarse)]:min-h-11">Recognized text<ChevronRight className="ml-auto size-3.5 transition-transform group-open/recognized:rotate-90" aria-hidden="true"/></summary><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed">{result.visible_text}</p></details>}
        </> : <p className="text-xs text-muted-foreground">{ai?.status==="running"?"Analysis in progress.":ai?.status==="pending"?status === "Not analyzed" ? "Not analyzed yet." : status === "Checking status" ? "Checking analysis settings." : status === "Waiting" ? "Waiting for analysis." : "Queued for analysis.":ai?.status==="failure"||ai?.status==="uncertain"?"Analysis requires retry.":"Not analyzed yet."}</p>}
          {!result && !bookmark.archived && ai?.status!=="running" && !ai?.manualRequested && <Button type="button" variant="outline" size="sm" disabled={request.isPending} onClick={()=>{
            const uncertain=ai?.status==="uncertain";
            if(uncertain&&!window.confirm("The previous request may have completed at the provider. Retry this image and potentially use additional allowance?"))return;
            request.mutate({...input,retryUncertain:uncertain});
          }}>{ai?.status==="failure"||ai?.status==="uncertain"?"Retry analysis":"Analyze image"}</Button>}
          {!result && ai?.status==="pending" && queuedReason && <p className="text-xs text-muted-foreground">{queuedReason}</p>}
          {!result && ai?.manualRequested && ai.status==="pending" && !queuedReason && <p className="text-xs text-muted-foreground">Requested manually. Waiting for the host scheduler and safety checks.</p>}
          </div>
        </details>
      </>}
      <details className="group/source border-t pt-2"><summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground [&::-webkit-details-marker]:hidden">Original source<ChevronRight className="ml-auto size-3.5 group-open/source:rotate-90"/></summary><div className="pt-2"><SourceDiscoverySection key={`${bookmark.id}:${assetId}`} bookmarkId={bookmark.id} assetId={assetId} suggestedText={result?.visible_text || result?.description} /></div></details>
    </section>
  );
}
