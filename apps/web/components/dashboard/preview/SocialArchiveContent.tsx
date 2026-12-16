"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useSocialArchive, useQueueSocialArchives } from "@/lib/socialArchive";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Download, ExternalLink } from "lucide-react";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import type { SocialArchiveView } from "@karakeep/shared/swipe/socialArchive";

const messages: Record<SocialArchiveView["status"],string>={pending:"Instagram archive queued",running:"Archiving Instagram media…",archived:"Stored locally",partial:"Partial archive",unavailable:"Media unavailable - original link preserved",uncertain:"Archive interrupted - no automatic retry",disabled:"Instagram archiving is disabled", "not-queued":"Not queued - older or archived bookmark", "not-web-capture":"Not queued - web capture source missing or unsupported", "budget-limit":"Monthly archive budget reached"};
export default function SocialArchiveContent({bookmarkId,originalUrl,children}:{bookmarkId:string;originalUrl:string;children:ReactNode}) {
  const query=useSocialArchive(bookmarkId,true);
  const archive=useQueueSocialArchives();
  // Refresh budget reconciliation while the preview remains open.
  useEffect(()=>{const timer=setInterval(()=>{void query.refetch();},30000);return()=>clearInterval(timer);},[bookmarkId,query.refetch]);
  const data=query.data;
  const [position,setPosition]=useState(0);
  const [showOriginal,setShowOriginal]=useState(false);
  useEffect(()=>{setPosition(0);setShowOriginal(false);},[bookmarkId]);
  const count=data?.media.length??0;
  const index=Math.min(position,Math.max(0,count-1));
  const item=data?.media[index];
  if(!data)return <>{children}</>;
  const note=<div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-xs text-muted-foreground" aria-live="polite"><span className="flex items-center gap-2">{messages[data.status]}{count>0&&` · ${count} ${count===1?"file":"files"}`}{data.canQueue&&["not-queued","not-web-capture"].includes(data.status)&&<Button size="sm" variant="outline" disabled={archive.isPending} onClick={()=>archive.queue([bookmarkId])}>Archive media</Button>}</span>{data.usedMicros!==undefined&&data.capMicros!==undefined&&<span title="Conservative local Actor budget; provider storage and transfer excluded">${((data.actualMicros??0)/1e6).toFixed(4)} settled · ${((data.heldMicros??data.usedMicros)/1e6).toFixed(2)} held · ${(data.capMicros/1e6).toFixed(2)} monthly limit</span>}</div>;
  if(!item || showOriginal)return <div className="flex h-full min-h-0 flex-col">{note}{item&&<Button size="sm" variant="ghost" onClick={()=>setShowOriginal(false)}>Show stored media</Button>}<div className="min-h-0 flex-1">{children}</div></div>;
  const url=getAssetUrl(item.assetId);
  return <div className="flex h-full min-h-0 flex-col" tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"){e.stopPropagation();e.preventDefault();setPosition(Math.max(0,index-1));}else if(e.key==="ArrowRight"){e.stopPropagation();e.preventDefault();setPosition(Math.min(count-1,index+1));}}}>
    {note}
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-muted/30 p-2">
      {item.mime==="video/mp4"?<video key={item.assetId} src={url} controls playsInline preload="metadata" className="max-h-full max-w-full object-contain"/>:<img key={item.assetId} src={url} alt={`Instagram slide ${index+1}`} className="max-h-full max-w-full object-contain"/>}
    </div>
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t px-2 py-2">
      {count>1&&<><Button size="icon-sm" variant="ghost" aria-label="Previous slide" disabled={index===0} onClick={()=>setPosition(index-1)}><ChevronLeft className="size-4"/></Button><span className="tabular-nums text-xs">{index+1} / {count}</span><Button size="icon-sm" variant="ghost" aria-label="Next slide" disabled={index===count-1} onClick={()=>setPosition(index+1)}><ChevronRight className="size-4"/></Button></>}
      <Button asChild size="sm" variant="ghost"><a href={url} download={`instagram-${index+1}.${item.mime==="video/mp4"?"mp4":item.mime==="image/jpeg"?"jpg":item.mime.split("/")[1]}`}><Download className="size-4"/> Download</a></Button>
      <Button size="sm" variant="ghost" onClick={()=>setShowOriginal(true)}>Website preview</Button>
      <Button asChild size="sm" variant="ghost"><a href={originalUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4"/> Original</a></Button>
    </div>
    {(data.creator||data.caption||data.publishedAt)&&<div className="max-h-32 shrink-0 overflow-y-auto border-t px-4 py-2 text-sm"><div className="flex flex-wrap items-center gap-2"><strong>{data.creator?`@${data.creator}`:"Instagram"}</strong>{data.publishedAt&&<span className="text-xs text-muted-foreground">{formatDate(data.publishedAt)}</span>}</div>{data.caption&&<p className="mt-1 whitespace-pre-wrap break-words">{data.caption}</p>}</div>}
  </div>;
}
function formatDate(value:string){const date=/^\d{10,13}$/.test(value)?new Date(Number(value)*(value.length===10?1000:1)):new Date(value);return Number.isNaN(date.getTime())?value:date.toLocaleDateString();}
