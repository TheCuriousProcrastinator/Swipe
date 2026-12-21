"use client";
import { useEffect, useState } from "react";
import { ArrowRight, CircleCheck, ExternalLink, FileText, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { uploadSummary, type UploadResult } from "./uploadResults";
const eventName = "swipe-upload-results";
export function notifyUploadResults(rows: UploadResult[]) {
  if (!rows.length) return;
  const row = rows[0];
  if (rows.length === 1) {
    const message = row.status === "added" ? "Piece added." : row.status === "duplicate" ? "This Piece already exists." : row.status === "cancelled" ? "Upload cancelled." : row.error || "Upload failed.";
    const options = row.bookmarkId ? {action:{label:"Open",onClick:()=>window.open(`/dashboard/preview/${row.bookmarkId}`,"_blank","noopener,noreferrer")}} : undefined;
    if (row.status === "failed") toast.error(message,options); else toast(message,options);
    return;
  }
  toast.custom((id) => (
    <div className="w-[340px] max-w-[calc(100vw-32px)] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-md">
      <div className="flex items-center gap-2">
        <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1 text-sm font-medium">Upload complete</span>
        <button type="button" aria-label="Dismiss upload notification" onClick={() => toast.dismiss(id)} className="rounded p-1 text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" /></button>
      </div>
      <p className="mt-1 text-[13px] text-muted-foreground">{uploadSummary(rows)}</p>
      <button type="button" className="mt-3 flex w-full items-center justify-between border-t border-border pt-3 text-sm font-medium hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { window.dispatchEvent(new CustomEvent(eventName,{detail:rows})); toast.dismiss(id); }}>View results <ArrowRight className="size-4" aria-hidden="true" /></button>
    </div>
  ), {duration:Infinity, dismissible:false});
}
function Thumbnail({file}:{file:File}) {
  const [url,setUrl] = useState<string>();
  useEffect(()=>{ if (!file.type.startsWith("image/")) return; const u=URL.createObjectURL(file); setUrl(u); return ()=>URL.revokeObjectURL(u); },[file]);
  return <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-muted">{url ? <img src={url} alt="" className="size-full object-cover"/> : <FileText className="size-5 text-muted-foreground"/>}</div>;
}
export function UploadResultsDialog() {
  const [rows,setRows]=useState<UploadResult[]>([]);
  useEffect(()=>{ const open=(e:Event)=>setRows((e as CustomEvent<UploadResult[]>).detail); window.addEventListener(eventName,open); return ()=>window.removeEventListener(eventName,open); },[]);
  const groups = [["added","Added"],["duplicate","Duplicates skipped"],["failed","Failed"],["cancelled","Cancelled"]] as const;
  return (
    <Dialog.Root open={rows.length>0} onOpenChange={open=>{if(!open)setRows([]);}}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-32px)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-background text-foreground shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95">
          <header className="relative shrink-0 px-6 pb-3 pt-6 pr-12">
            <Dialog.Title className="text-base font-semibold">Upload results</Dialog.Title>
            <Dialog.Description className="mt-1 text-[13px] text-muted-foreground">{uploadSummary(rows)}</Dialog.Description>
            <Dialog.Close aria-label="Close upload results" className="absolute right-5 top-5 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" /></Dialog.Close>
          </header>
          <div className="min-h-0 overflow-y-auto px-6 pb-6">
            {groups.map(([status,label])=>{
              const items=rows.filter(r=>r.status===status);
              if (!items.length) return null;
              return <section key={status} className="py-3 first:pt-0 last:pb-0 [&+section]:border-t [&+section]:border-border">
                <h3 className="mb-1 text-xs font-medium text-muted-foreground">{label} · {items.length}</h3>
                {items.map((row,i)=>{
                  const content=<><Thumbnail file={row.file}/><span className="min-w-0 flex-1"><span className="block break-all font-medium">{row.file.name}</span>{row.error && <span className="block text-xs text-destructive">{row.error}</span>}</span>{row.bookmarkId && <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>}</>;
                  const style="flex min-h-16 items-center gap-3 rounded-md px-2 py-2 text-sm";
                  return row.bookmarkId ? <a key={i} href={`/dashboard/preview/${row.bookmarkId}`} target="_blank" rel="noopener noreferrer" aria-label={`${status==="duplicate"?"Open original":"Open"} ${row.file.name} in new tab`} className={`${style} hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring`}>{content}</a> : <div key={i} className={style}>{content}</div>;
                })}
              </section>;
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
