"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { SocialArchiveView } from "@karakeep/shared/swipe/socialArchive";
export function useSocialArchive(bookmarkId:string,enabled:boolean){
  return useQuery({queryKey:["swipe-social",bookmarkId],enabled,queryFn:async({signal})=>{const response=await fetch(`/api/swipe-social/${encodeURIComponent(bookmarkId)}`,{signal,cache:"no-store"});if(!response.ok)throw new Error("Archive unavailable");return await response.json() as SocialArchiveView;},retry:false,staleTime:15000,refetchInterval:q=>q.state.status!=="error"&&["pending","running","budget-limit"].includes(q.state.data?.status??"pending")?10000:false});
}
export function useQueueSocialArchives(){
 const client=useQueryClient();
 const mutation=useMutation({mutationFn:async(ids:string[])=>{
   const res=await fetch("/api/swipe-social/queue",{method:"POST",headers:{"Content-Type":"application/json","X-Swipe-Archive":"1"},body:JSON.stringify({bookmarkIds:ids})});
   if(!res.ok)throw new Error(res.status===403?"Instagram archiving is disabled":"Archive request failed");
   return await res.json() as {queued:number;skipped:number;budgetLimit:boolean};
 },onSuccess:(result,ids)=>{
   for(const id of ids)void client.invalidateQueries({queryKey:["swipe-social",id]});
   if(result.budgetLimit)toast.error("Monthly archive budget reached");
   else if(result.queued)toast.success(`${result.queued} queued for archiving${result.skipped?`; ${result.skipped} skipped`:""}`);
   else toast.info("Nothing queued. Items already requested or not eligible.");
 },onError:error=>toast.error(error.message)});
 return {isPending:mutation.isPending,queue:(ids:string[])=>{
   const unique=[...new Set(ids)];if(!unique.length||mutation.isPending)return;
   if(unique.length>100){toast.error("Select up to 100 Instagram posts at a time");return;}
   if(window.confirm(`Archive media for ${unique.length} Instagram ${unique.length===1?"post":"posts"}? Only proceed if authorized to retrieve the media. Apify usage is subject to the monthly limit; each dispatched job may cost up to $0.10 in Actor charges.`))mutation.mutate(unique);
 }};
}
