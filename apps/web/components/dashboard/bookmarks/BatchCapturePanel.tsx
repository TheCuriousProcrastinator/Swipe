"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FileText, ImagePlus, X, Type } from "lucide-react";
import { FONT_ACCEPT, isFontFile } from "@karakeep/shared/swipe/fontTypes";
import BatchCollectionPicker from "./BatchCollectionPicker";
import { TagsEditor } from "./TagsEditor";

import {
  MAX_BATCH_FILES,
  type BatchCapture,
  type CaptureItem,
} from "./useBatchCapture";

function FilePreview({ item }: { item: CaptureItem }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!item.file.type.startsWith("image/")) return;

    const objectUrl = URL.createObjectURL(item.file);
    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [item.file]);

  return (
    <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-muted">
      {url && !failed ? (
        <Image
          alt=""
          src={url}
          unoptimized
          fill
          className="object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        isFontFile(item.file) ? <Type className="size-7 text-muted-foreground" /> : <FileText className="size-7 text-muted-foreground" />
      )}
    </div>
  );
}

export default function BatchCapturePanel({
  batch,
  dragging,
  disabled,
  onDone,
}: {
  batch: BatchCapture;
  dragging: boolean;
  disabled: boolean;
  onDone: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const total = batch.items.length;
  const saved = batch.items.filter((item) => item.status === "saved" && !item.duplicate).length;
  const duplicates = batch.items.filter(item=>item.status === "saved" && item.duplicate).length;
  const failed = batch.items.filter(
    (item) => item.status === "failed" || item.status === "uncertain",
  ).length;

  const totalBytes = batch.items.reduce((sum, item) => sum + item.file.size, 0);
  const uploadedBytes = batch.items.reduce((sum, item) => sum + item.file.size * (item.upload || item.status === "saved" ? 1 : batch.progress[item.id] ?? 0), 0);
  const complete = total > 0 && batch.items.every(item => item.status === "saved" || item.status === "cancelled");

  return (
    <>
    {batch.duplicateDialog}
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept={`image/*,application/pdf,video/mp4,video/quicktime,.mp4,.mov,${FONT_ACCEPT}`}
        multiple
        hidden
        disabled={disabled || batch.started}
        onChange={(event) => {
          batch.enqueue(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = "";
        }}
      />

      {!batch.started && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center text-sm transition-colors hover:bg-accent/50 disabled:opacity-50",
            dragging
              ? "border-foreground bg-accent"
              : "border-border text-muted-foreground",
          )}
        >
          <ImagePlus className="size-6" />
          <span className="font-medium text-foreground">
            Drop files or click to browse
          </span>
          <span>Up to {MAX_BATCH_FILES} images, PDFs, fonts or videos per batch</span>
        </button>
      )}

      {total > 0 && (
        <>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">
              {total} {total === 1 ? "file" : "files"}
            </span>
            {!batch.started && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={batch.reset}
              >
                Clear all
              </Button>
            )}
          </div>

          <div className="grid max-h-[35dvh] grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-4">
            {batch.items.map((item) => (
              <div key={item.id} className="relative min-w-0">
                <FilePreview item={item} />

                {!batch.started && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute right-1 top-1 rounded-full shadow-sm"
                    onClick={() => batch.remove(item.id)}
                  >
                    <X className="size-4" />
                  </Button>
                )}

                <p
                  className="mt-1 truncate text-xs text-muted-foreground"
                  title={item.file.name}
                >
                  {item.file.name}
                </p>

                {isFontFile(item.file) && (
                  <input aria-label={`Source URL for ${item.file.name}`} type="url" placeholder="Source URL (optional)" maxLength={2048} value={item.fontSourceUrl ?? ""} disabled={batch.started} onChange={e=>batch.setFontSourceUrl(item.id,e.currentTarget.value)} className="mt-1 w-full min-w-0 rounded border bg-background px-1 py-1 text-xs" />
                )}
                {item.status !== "queued" && (
                  <p className="text-xs font-medium">
                    {item.status === "saved" ? (item.duplicate ? "Duplicate skipped" : "Added") :
                      (item.status === "cancelled" || batch.cancelledIds.includes(item.id)) ? "Cancelled" :
                      item.status === "saving" ? "Saving..." :
                      item.status === "uncertain" ? "Check required" :
                      "Failed"}
                  </p>
                )}

                {batch.started && item.status !== "saved" && (
                  <progress aria-label={`Upload ${item.file.name}`} className="h-1 w-full accent-foreground" max={1} value={item.upload ? 1 : batch.progress[item.id] ?? 0} />
                )}
                {batch.saving && !batch.cancelledIds.includes(item.id) && (item.status === "queued" || (item.status === "saving" && !item.upload)) && (
                  <Button type="button" variant="outline" size="sm" onClick={() => batch.cancel(item.id)}>Cancel</Button>
                )}
                {item.error && !batch.cancelledIds.includes(item.id) && (
                  <p className="break-words text-xs text-destructive">
                    {item.error}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">
              Shared tags (optional)
            </p>
            <TagsEditor
              tags={batch.tags}
              disabled={batch.started}
              placeholder="Search or create tags..."
              onAttach={batch.addTag}
              onDetach={({ tagName }) => batch.removeTag(tagName)}
            />
            {!batch.started && (
              <p className="text-xs text-muted-foreground">
                Select a suggestion or press Enter to add a tag.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">
              Collection (optional)
            </p>
            <BatchCollectionPicker
              collections={batch.collections}
              value={batch.collectionId}
              disabled={batch.started}
              onChange={batch.setCollectionId}
            />
            <p className="text-xs text-muted-foreground">
              Smart collections are filled automatically by their rules.
            </p>
          </div>

          {batch.started && (
            <div className="space-y-2" aria-live="polite">
              <p className="text-sm">
                {saved} added{duplicates > 0 && ` · ${duplicates} duplicates skipped`}
                {failed > 0 && ` · ${failed} need attention`}
              </p>
              <progress
                aria-label="Batch upload progress"
                className="h-2 w-full accent-foreground"
                max={Math.max(1, totalBytes)}
                value={uploadedBytes}
              />
            </div>
          )}

          {batch.saving && <Button type="button" variant="outline" className="w-full" onClick={batch.cancelAll}>Cancel remaining uploads</Button>}
          <Button
            type="button"
            disabled={disabled || batch.saving}
            className="w-full bg-foreground text-background hover:bg-foreground/85"
            onClick={() => {
              if (complete) onDone();
              else void batch.saveAll();
            }}
          >
            {complete
              ? "Done"
              : batch.saving
                ? "Saving..."
                : batch.started
                  ? "Retry remaining"
                  : `Save all (${total})`}
          </Button>
        </>
      )}
    </div>
    </>
  );
}
