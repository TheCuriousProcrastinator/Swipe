"use client";
import { useRef, useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import type { ZUploadResponse } from "@karakeep/shared/types/uploads";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
type Candidate = { bookmarkId: string; assetId: string; distance: number };
type Choice = { bookmarkId: string } | { cancel: true } | undefined;
export function useDuplicateComparison() {
  const api = useTRPC();
  const client = useQueryClient();
  const [request,setRequest] = useState<{upload: ZUploadResponse; candidates: Candidate[]} | null>(null);
  const [index,setIndex] = useState(0);
  const resolve = useRef<((choice: Choice) => void) | null>(null);
  const { mutateAsync: discard } = useDiscard();
  function finish(choice: Choice) { const callback=resolve.current; resolve.current=null; setRequest(null); callback?.(choice); }
  useEffect(() => () => { resolve.current?.({cancel:true}); resolve.current=null; }, []);
  async function compare(upload: ZUploadResponse, signal?: AbortSignal): Promise<Choice> {
    if (!upload.contentType.startsWith("image/")) return;
    const candidates = await client.fetchQuery(api.assets.visualDuplicateCandidates.queryOptions({assetId:upload.assetId},{staleTime:0}));
    if (signal?.aborted) { await discard({assetId:upload.assetId}); return {cancel:true}; }
    if (!candidates.length) return;
    if (resolve.current) throw new Error("Another comparison is pending");
    const abort = () => finish({cancel:true});
    signal?.addEventListener("abort",abort,{once:true});
    const choice = await new Promise<Choice>(done => { resolve.current=done; setIndex(0); setRequest({upload,candidates}); if(signal?.aborted) abort(); });
    signal?.removeEventListener("abort",abort);
    if (choice) await discard({assetId:upload.assetId});
    return choice;
  }
  const candidate=request?.candidates[index];
  const dialog=<Dialog open={!!request} onOpenChange={open=>{if(!open)finish({cancel:true});}}><DialogContent size="lg" onInteractOutside={event=>event.preventDefault()}><DialogTitle>Possible duplicate</DialogTitle><DialogDescription>Compare these images before saving your Piece.</DialogDescription>{request && candidate && <><div className="grid grid-cols-2 gap-3">{[{label:"Incoming image",id:request.upload.assetId},{label:"Existing Piece",id:candidate.assetId}].map(image=><div key={image.label}><p className="mb-2 text-sm">{image.label}</p><img src={getAssetUrl(image.id)} alt={image.label} className="h-56 w-full rounded-lg bg-muted object-contain" /></div>)}</div>{request.candidates.length>1 && <div className="flex items-center justify-between"><Button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous</Button><span>{index+1} / {request.candidates.length}</span><Button disabled={index===request.candidates.length-1} onClick={()=>setIndex(i=>i+1)}>Next</Button></div>}<div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={()=>finish({cancel:true})}>Cancel</Button><Button variant="outline" onClick={()=>finish(undefined)}>Keep both</Button><Button onClick={()=>finish({bookmarkId:candidate.bookmarkId})}>Use existing</Button></div></>}</DialogContent></Dialog>;
  return {compare,dialog};
}
import { useMutation } from "@tanstack/react-query";
function useDiscard(){const api=useTRPC();return useMutation(api.assets.discardDuplicateUpload.mutationOptions());}
