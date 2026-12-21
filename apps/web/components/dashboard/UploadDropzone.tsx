"use client";

import React, { useCallback, useState } from "react";
import { notifyUploadResults } from "./bookmarks/UploadResultsDialog";
import type { UploadResult } from "./bookmarks/uploadResults";
import { BOOKMARK_DRAG_MIME } from "@/lib/bookmark-drag";
import useUpload from "@/lib/hooks/upload-file";
import { uploadWithProgress } from "./bookmarks/uploadProgress";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { captureAssetType } from "@karakeep/shared/swipe/fontTypes";
import DropZone from "react-dropzone";

import { useCreateBookmarkWithPostHook } from "@karakeep/shared-react/hooks/bookmarks";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";

import { useDuplicateComparison } from "./bookmarks/useDuplicateComparison";
import LoadingSpinner from "../ui/spinner";

export function useUploadAsset(compare?: ReturnType<typeof useDuplicateComparison>["compare"]) {
  const { mutateAsync: createBookmark } = useCreateBookmarkWithPostHook();
  const { mutateAsync: runUploadAsset } = useUpload({});
  const api = useTRPC();
  const { mutateAsync: discard } = useMutation(api.assets.discardDuplicateUpload.mutationOptions());
  return useCallback(async (file: File, silent = false, signal?: AbortSignal, onProgress: (fraction: number) => void = () => {}): Promise<UploadResult> => {
    let result: UploadResult;
    try {
      if (signal?.aborted) return {file,status:"cancelled"};
      if (file.type === "text/markdown" || file.name.endsWith(".md")) {
        const resp = await createBookmark({type:BookmarkTypes.TEXT,text:await file.text(),title:file.name.replace(/\.md$/i,""),source:"web"});
        result = {file,status:resp.alreadyExists?"duplicate":"added",bookmarkId:resp.id};
      } else {
        const upload = signal ? await uploadWithProgress(file, signal, onProgress) : await runUploadAsset(file);
        if (signal?.aborted) { await discard({assetId:upload.assetId}); return {file,status:"cancelled"}; }
        const choice = await compare?.(upload, signal);
        if (choice && "cancel" in choice) result = {file,status:"cancelled"};
        else if (choice && "bookmarkId" in choice) result = {file,status:"duplicate",bookmarkId:choice.bookmarkId};
        else if (signal?.aborted) { await discard({assetId:upload.assetId}); result = {file,status:"cancelled"}; }
        else {
          const resp = await createBookmark({...upload,type:BookmarkTypes.ASSET,assetType:captureAssetType(upload.contentType),source:"web"});
          result = {file,status:resp.alreadyExists?"duplicate":"added",bookmarkId:resp.id};
        }
      }
    } catch (e) { result = e instanceof DOMException && e.name === "AbortError" ? {file,status:"cancelled"} : {file,status:"failed",error:e instanceof Error?e.message:String(e)}; }
    if (!silent) notifyUploadResults([result]);
    return result;
  },[runUploadAsset,createBookmark,compare,discard]);
}

export default function UploadDropzone({
  children,
}: {
  children: React.ReactNode;
}) {
  const [numUploading, setNumUploading] = useState(0);
  const { t } = useTranslation();
  const [numUploaded, setNumUploaded] = useState(0);
  const [activeFraction, setActiveFraction] = useState(0);
  const percent = numUploading ? Math.min(100, Math.floor(100 * (numUploaded + Math.min(activeFraction, 0.99)) / numUploading)) : 0;
  const comparison = useDuplicateComparison();
  const runUpload = useUploadAsset(comparison.compare);
  const busy = React.useRef(false);
  const controller = React.useRef<AbortController | null>(null);
  const [cancelling,setCancelling] = useState(false);
  const [isDragging, setDragging] = useState(false);
  const onDrop = async (acceptedFiles: File[]) => {
    setDragging(false);
    if (busy.current || !acceptedFiles.length) return;
    busy.current = true;
    const batch = new AbortController();
    controller.current = batch;
    setCancelling(false);
    setNumUploading(acceptedFiles.length);
    setNumUploaded(0);
    setActiveFraction(0);
    const rows: UploadResult[] = [];
    try {
      for (const file of acceptedFiles) {
        rows.push(batch.signal.aborted ? {file,status:"cancelled"} : await runUpload(file,true,batch.signal,setActiveFraction));
        setActiveFraction(0);
        setNumUploaded(c=>c+1);
      }
      notifyUploadResults(rows);
    } finally { busy.current=false; controller.current=null; setCancelling(false); setNumUploading(0); setNumUploaded(0); setActiveFraction(0); }
  };

  return (
    <>
    <DropZone
      noClick
      onDrop={onDrop}
      onDragEnter={(e) => {
        // Don't show overlay for internal bookmark card drags
        if (e.dataTransfer.types.includes("Files") && !e.dataTransfer.types.includes(BOOKMARK_DRAG_MIME)) {
          setDragging(true);
        }
      }}
      onDragLeave={() => setDragging(false)}
    >
      {({ getRootProps, getInputProps }) => (
        <div {...getRootProps({ className: "flex flex-1 flex-col" })}>
          <input {...getInputProps()} hidden />
          <div
            className={cn(
              "fixed inset-0 z-50 flex h-full w-full items-center justify-center bg-gray-200 opacity-90",
              isDragging || numUploading > 0 ? undefined : "hidden",
            )}
          >
            {numUploading > 0 ? (
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-2">
                <p className="text-2xl font-bold text-gray-700">
                  {cancelling ? "Cancelling upload…" : `Uploading ${numUploaded} / ${numUploading}`}
                </p>
                <LoadingSpinner />
                </div>
                <div className="flex w-60 flex-col items-center gap-2">
                  <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 w-full overflow-hidden rounded-full bg-gray-400/40 dark:bg-gray-600">
                    <div className="h-full rounded-full bg-gray-700 transition-[width] duration-200 motion-reduce:transition-none dark:bg-gray-300" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="text-xs text-gray-600 dark:text-gray-300">{cancelling ? "Stopping remaining uploads…" : `${percent}% completed`}</span>
                </div>
                <button type="button" disabled={cancelling} onClick={event=>{event.stopPropagation();setCancelling(true);controller.current?.abort();}} className="rounded-md border border-gray-400 bg-white px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-50">Cancel upload</button>
              </div>
            ) : (
              <p className="text-2xl font-bold text-gray-700">
                {t("editor.drop_files")}
              </p>
            )}
          </div>
          {children}
        </div>
      )}
    </DropZone>
    {comparison.dialog}
    </>
  );
}
