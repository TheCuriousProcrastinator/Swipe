"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Search } from "lucide-react";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { allowanceWaitReason } from "@karakeep/shared/swipe/allowanceWaitReason";
import type { ResearchView } from "@karakeep/shared/swipe/sourceResearch";
import { publicResearchQuery } from "@karakeep/shared/swipe/sourceResearch";
export function SourceDiscoverySection({bookmarkId,assetId,suggestedText}:{bookmarkId:string;assetId:string;suggestedText?:string}){
 const url=`/api/swipe-source/${encodeURIComponent(bookmarkId)}`;
 const [draft,setDraft]=useState<string|null>(null);
 const text=draft??(suggestedText??"").slice(0,1000);
 const query=useQuery({queryKey:["swipe-source",bookmarkId,assetId],queryFn:async()=>{const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw new Error("Source discovery unavailable");return await r.json() as ResearchView;},refetchInterval:q=>["queued","running"].includes(q.state.data?.status??"")?5000:false,retry:false});
 const request=useMutation({mutationFn:async()=>{const r=await fetch(url,{method:"POST",headers:{"x-swipe-source-discovery":"1","Content-Type":"application/json"},body:JSON.stringify({assetId,query:text})});if(!r.ok){const body=await r.json();throw new Error(body.error??"Search failed");}},onSettled:()=>{void query.refetch();}});
 const data=query.data;
 const api=useTRPC();
 const allowance=useQuery(api.swipeIntelligence.allowanceSettings.queryOptions(undefined,{enabled:data?.status==="queued",refetchInterval:data?.status==="queued"?5000:false}));
 if(!data&&!query.isError)return null;
 return <section aria-label="Original source" className="flex flex-col gap-2 text-sm min-w-0"><Separator/>
 <div className="flex items-center justify-between gap-2"><span className="font-medium">Original source</span>{data?.enabled&&<span className="text-xs text-muted-foreground">{data.used}/{data.limit} requests this month</span>}</div>
 {query.isError?<p className="text-xs text-muted-foreground">Source search unavailable.</p>:data?.status==="success"&&data.result?<>
 <p className="text-xs text-muted-foreground">Web research candidates, not verified image matches or authorship.</p>
 {data.result.candidates.length===0?<p className="text-xs text-muted-foreground">No cited candidate pages found.</p>:<div className="space-y-2">{data.result.candidates.map(c=><div key={c.url} className="rounded border p-2"><a href={c.url} target="_blank" rel="noopener noreferrer" className="break-words text-xs font-medium underline">{c.title}</a><p className="break-all text-xs text-muted-foreground">{new URL(c.url).hostname}</p></div>)}</div>}
 {data.result.research_summary&&<p className="break-words text-xs leading-relaxed">{data.result.research_summary}</p>}
 </>:data?.status==="queued"||request.isPending?<p className="text-xs text-muted-foreground">{allowanceWaitReason(allowance.data) ?? "Queued. Waiting for the host scheduler, backup and subscription allowance checks."}</p>:data?.status==="running"?<p className="text-xs text-muted-foreground">Researching public sources…</p>:data?.status==="uncertain"?<p className="text-xs text-muted-foreground">Search expired or needs review. No automatic retry.</p>:data?.enabled?<>
 <label className="text-xs text-muted-foreground" htmlFor={`source-text-${bookmarkId}`}>Review public search text (brand, ad copy, or subject). Only this text is sent; no image or private notes.</label>
 <textarea id={`source-text-${bookmarkId}`} className="w-full resize-y rounded-md border bg-background p-2 text-xs" rows={3} maxLength={1000} value={text} onChange={e=>setDraft(e.currentTarget.value)} placeholder="Brand or distinctive public text"/>
 <Button type="button" variant="outline" size="sm" disabled={!publicResearchQuery(text)||data.used>=data.limit||request.isPending} onClick={()=>{if(window.confirm("Send the reviewed text to native web search using your Hermes subscription? No image is sent; this uses shared account allowance."))request.mutate();}}><Search className="size-4"/>Find original source</Button>
 </>:<p className="text-xs text-muted-foreground">Source search is not enabled for this account.</p>}
 {data?.legacy&&<details className="rounded border p-2 text-xs"><summary className="cursor-pointer">Previous reverse-image evidence</summary><p className="text-muted-foreground">Historical Google Vision matches, unverified.</p>{data.legacy.labels.length>0&&<p>{data.legacy.labels.join(", ")}</p>}{data.legacy.candidates.map(c=><p key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer" className="break-words underline">{c.title}</a> · {c.full} full / {c.partial} partial</p>)}</details>}
 {request.isError&&<p className="text-xs text-destructive">{request.error.message}</p>}
 </section>;
}
