"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/sonner";

import { useBookmarkGridContext } from "@karakeep/shared-react/hooks/bookmark-grid-context";
import {
  useCreateBookmark,
  useUpdateBookmarkTags,
} from "@karakeep/shared-react/hooks/bookmarks";
import {
  useAddBookmarkToList,
  useBookmarkLists,
} from "@karakeep/shared-react/hooks/lists";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { BookmarkTypes } from "@karakeep/shared/types/bookmarks";
import { captureAssetType, isFontFile, isNativeVideoFile, validFontSourceUrl } from "@karakeep/shared/swipe/fontTypes";
import type { ZBookmarkTags } from "@karakeep/shared/types/tags";
import { addBatchTag, removeBatchTag } from "./batchTags";
import { useDuplicateComparison } from "./useDuplicateComparison";
import { notifyUploadResults } from "./UploadResultsDialog";
import type { UploadResult } from "./uploadResults";
import { uploadWithProgress } from "./uploadProgress";

import {
  newBatchCheckpoint,
  saveBatchItem,
  type BatchCheckpoint,
} from "./batchCapture";

export const MAX_BATCH_FILES = 50;

export interface CaptureItem extends BatchCheckpoint {
  id: number;
  file: File;
  fontSourceUrl?: string;
}

export function useBatchCapture(enabled: boolean) {
  const api = useTRPC();
  const comparison = useDuplicateComparison();
  const queryClient = useQueryClient();
  const grid = useBookmarkGridContext();

  const { data: lists } = useBookmarkLists(undefined, {
    enabled,
  });

  const collections = (lists?.data ?? []).filter(
    (list) =>
      list.type === "manual" &&
      (list.userRole === "owner" || list.userRole === "editor"),
  );

  const { mutateAsync: createBookmark } = useCreateBookmark({
    retry: false,
  });

  const { mutateAsync: updateTags } = useUpdateBookmarkTags({
    retry: false,
  });

  const { mutateAsync: addToList } = useAddBookmarkToList({
    retry: false,
  });

  const [items, setItems] = useState<CaptureItem[]>([]);
  const [tags, setTags] = useState<ZBookmarkTags[]>([]);
  const [chosenList, setChosenList] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [saving, setSaving] = useState(false);

  const busy = useRef(false);
  const cancelled = useRef(new Set<number>());
  const active = useRef<{ id: number; controller: AbortController } | null>(null);
  const [progress, setProgress] = useState<Record<number, number>>({});
  const [cancelledIds, setCancelledIds] = useState<number[]>([]);

  function cancel(id: number) {
    cancelled.current.add(id);
    setCancelledIds(Array.from(cancelled.current));
    if (active.current?.id === id) active.current.controller.abort();
  }
  const sequence = useRef(0);

  const collectionId = chosenList ?? grid?.listId ?? "";

  function enqueue(files: File[]) {
    if (!enabled || busy.current || started) return;

    const accepted = files.filter(
      (file) =>
        file.type.startsWith("image/") ||
        file.type === "application/pdf" || isFontFile(file) || isNativeVideoFile(file),
    );

    if (accepted.length !== files.length) {
      toast({
        description: "Choose image, PDF, font or MP4/MOV video files.",
        variant: "destructive",
      });
    }

    const available = MAX_BATCH_FILES - items.length;

    if (accepted.length > available) {
      toast({
        description: `A batch supports up to ${MAX_BATCH_FILES} files.`,
      });
    }

    const additions = accepted.slice(0, available).map(
      (file): CaptureItem => ({
        ...newBatchCheckpoint(),
        id: ++sequence.current,
        file,
      }),
    );

    setItems((current) => [
      ...current,
      ...additions.slice(0, MAX_BATCH_FILES - current.length),
    ]);
  }

  function remove(id: number) {
    if (busy.current || started) return;
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function reset() {
    if (busy.current) return;
    setItems([]);
    setProgress({});
    cancelled.current.clear();
    setCancelledIds([]);
    setTags([]);
    setChosenList(null);
    setStarted(false);
  }

  async function saveAll() {
    if (!enabled || busy.current || items.length === 0) return;

    if (items.some(item => item.fontSourceUrl?.trim() && !validFontSourceUrl(item.fontSourceUrl.trim()))) {
      toast({description:"Font source URLs must start with http:// or https://.",variant:"destructive"});
      return;
    }
    cancelled.current.clear();
    setCancelledIds([]);
    busy.current = true;
    setSaving(true);
    setStarted(true);

    const attach = [
      ...tags.map((tag) =>
        tag.id.startsWith("batch-draft:")
          ? { tagName: tag.name }
          : { tagId: tag.id },
      ),
      ...(grid?.tagId ? [{ tagId: grid.tagId }] : []),
    ];

    const pending = items.filter((item) => item.status !== "saved" && item.status !== "cancelled");

    const results = new Map(items.map(item=>[item.id,item]));
    try {
      for (const item of pending) {
        if (cancelled.current.has(item.id)) { const updated: CaptureItem = {...item,status:"cancelled"}; results.set(item.id,updated); setItems(current=>current.map(row=>row.id===item.id?updated:row)); continue; }
        const result = await saveBatchItem(
          item,
          {
            upload: async () => {
              const controller = new AbortController();
              active.current = { id: item.id, controller };
              setProgress(current => ({ ...current, [item.id]: 0 }));
              try {
                return await uploadWithProgress(item.file, controller.signal, fraction =>
                  setProgress(current => ({ ...current, [item.id]: fraction })),
                );
              } finally {
                active.current = null;
              }
            },

            beforeCreate: comparison.compare,
            create: async (upload) => {
              const result = await createBookmark({
                ...upload,
                type: BookmarkTypes.ASSET,
                assetType: captureAssetType(upload.contentType),
                ...(captureAssetType(upload.contentType) === "font" && item.fontSourceUrl?.trim() ? {sourceUrl:item.fontSourceUrl.trim()} : {}),
                source: "web",
                archived: grid?.archived,
                favourited: grid?.favourited,
              });

              return {id:result.id,alreadyExists:result.alreadyExists};
            },

            recover: async (upload) => {
              const data = await queryClient.fetchQuery(
                api.bookmarks.getBookmarks.queryOptions(
                  {
                    limit: 100,
                    sortOrder: "desc",
                    includeContent: false,
                  },
                  { staleTime: 0 },
                ),
              );

              const matches = data.bookmarks.filter(
                (bookmark) =>
                  bookmark.content.type === BookmarkTypes.ASSET &&
                  bookmark.content.assetId === upload.assetId,
              );

              return matches.length === 1 ? matches[0].id : undefined;
            },

            tags: async (bookmarkId) => {
              if (attach.length) {
                await updateTags({
                  bookmarkId,
                  attach,
                  detach: [],
                });
              }
            },

            collect: async (bookmarkId) => {
              if (collectionId) {
                await addToList({
                  bookmarkId,
                  listId: collectionId,
                });
              }
            },
          },
          (updated) =>
            setItems((current) =>
              current.map((row) => row.id === updated.id ? updated : row),
            ),
        );
        const final = cancelled.current.has(item.id) && !result.bookmarkId && !result.createUncertain && !result.upload ? {...result,status:"cancelled" as const,error:null} : result;
        results.set(item.id,final);
        setItems(current=>current.map(row=>row.id===item.id?final:row));
      }
      notifyUploadResults(Array.from(results.values()).map((item):UploadResult=>({file:item.file,status:item.status==="saved"?(item.duplicate?"duplicate":"added"):item.status==="cancelled"?"cancelled":"failed",bookmarkId:item.bookmarkId??undefined,error:item.error??undefined})));

      await queryClient.invalidateQueries(
        api.bookmarks.getBookmarks.pathFilter(),
      );

      await queryClient.invalidateQueries(api.lists.stats.pathFilter());
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return {
    items,
    duplicateDialog: comparison.dialog,
    progress,
    cancelledIds,
    cancel,
    cancelAll: () => { for (const item of items) if (item.status === "queued" || active.current?.id === item.id) cancel(item.id); },
    setFontSourceUrl: (id:number,value:string) => {
      if (!started && !busy.current) setItems(current=>current.map(item=>item.id===id ? {...item,fontSourceUrl:value}:item));
    },
    tags,
    addTag: (tag: { tagName: string; tagId?: string }) => {
      if (!started && !busy.current) {
        setTags((current) => addBatchTag(current, tag));
      }
    },
    removeTag: (name: string) => {
      if (!started && !busy.current) {
        setTags((current) => removeBatchTag(current, name));
      }
    },
    collectionId,
    setCollectionId: setChosenList,
    collections,
    started,
    saving,
    isBusy: () => busy.current,
    enqueue,
    remove,
    reset,
    saveAll,
  };
}

export type BatchCapture = ReturnType<typeof useBatchCapture>;
