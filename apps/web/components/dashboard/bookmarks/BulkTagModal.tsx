"use client";

import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LoadingSpinner from "@/components/ui/spinner";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useUpdateBookmarkTags } from "@karakeep/shared-react/hooks/bookmarks";
import { useTRPC } from "@karakeep/shared-react/trpc";
import type { ZBookmark } from "@karakeep/shared/types/bookmarks";
import type { ZBookmarkTags } from "@karakeep/shared/types/tags";

import { runOrganizationBatch } from "./bulkOrganization";
import { TagsEditor } from "./TagsEditor";
import { useFocusTagInputOnOpen } from "./TagModal";

export default function BulkTagModal({
  bookmarkIds,
  open,
  setOpen,
}: {
  bookmarkIds: string[];
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const api = useTRPC();
  const queryClient = useQueryClient();
  const focusTagInput = useFocusTagInputOnOpen();

  const [ids] = useState(() => [...new Set(bookmarkIds)]);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  const results = useQueries({
    queries: ids.map((bookmarkId) =>
      api.bookmarks.getBookmark.queryOptions({ bookmarkId }),
    ),
  });

  const selected = results
    .map((result) => result.data)
    .filter((bookmark): bookmark is ZBookmark => !!bookmark);

  const loading = results.some((result) => result.isPending);
  const loadFailed =
    results.some((result) => result.isError) ||
    (!loading && selected.length !== ids.length);

  const { mutateAsync } = useUpdateBookmarkTags({ retry: false });

  async function changeTag(
    action: "add" | "remove",
    tag: { tagName: string; tagId?: string },
  ) {
    if (running.current || loading || loadFailed) return;
    if (action === "remove" && !tag.tagId) return;

    running.current = true;
    setBusy(true);
    setProgress(`Processing 0 of ${ids.length}`);

    try {
      const result = await runOrganizationBatch(
        ids,
        (bookmarkId) =>
          mutateAsync({
            bookmarkId,
            attach:
              action === "add"
                ? [tag.tagId
                    ? { tagId: tag.tagId }
                    : { tagName: tag.tagName }]
                : [],
            detach:
              action === "remove" && tag.tagId
                ? [{ tagId: tag.tagId }]
                : [],
          }),
        (done, total) => {
          setProgress(`Processing ${done} of ${total}`);
        },
      );

      await Promise.allSettled([
        queryClient.invalidateQueries(
          api.bookmarks.getBookmark.pathFilter(),
        ),
        queryClient.invalidateQueries(
          api.bookmarks.getBookmarks.pathFilter(),
        ),
        queryClient.invalidateQueries(
          api.bookmarks.searchBookmarks.pathFilter(),
        ),
      ]);

      const message =
        `${result.succeeded.length} of ${ids.length} updated`;

      setProgress(
        result.failed.length
          ? `${message}. ${result.failed.length} unconfirmed.`
          : `${message}.`,
      );

      if (result.failed.length) {
        toast.error(
          "Some updates could not be confirmed. Review the tag counts before retrying.",
        );
      } else {
        toast.success(`${tag.tagName}: ${message}`);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const counts = new Map<
    string,
    { tag: ZBookmarkTags; count: number }
  >();

  for (const bookmark of selected) {
    for (const tag of bookmark.tags) {
      counts.set(tag.id, {
        tag,
        count: (counts.get(tag.id)?.count ?? 0) + 1,
      });
    }
  }

  const rows = [...counts.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.tag.name.localeCompare(b.tag.name),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!running.current) setOpen(next);
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        hideCloseBtn={busy}
        {...focusTagInput}
      >
        <DialogHeader>
          <DialogTitle>Edit tags for {ids.length} elements</DialogTitle>
          <DialogDescription>
            Add a tag to every selected element, or remove an existing tag.
          </DialogDescription>
        </DialogHeader>

        <TagsEditor
          tags={[]}
          addOnly
          variant="inline"
          disabled={busy || loading || loadFailed}
          onAttach={(tag) => void changeTag("add", tag)}
          onDetach={(tag) => void changeTag("remove", tag)}
        />

        <DialogBody className="h-72 max-h-[45dvh] flex-none">
          {loading ? (
            <LoadingSpinner className="mx-auto my-6 size-5" />
          ) : loadFailed ? (
            <p className="py-4 text-sm text-destructive">
              Some elements could not be loaded. Close and reopen the editor.
            </p>
          ) : rows.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No tags on the selected elements.
            </p>
          ) : (
            <div className="divide-y">
              {rows.map(({ tag, count }) => (
                <div
                  key={tag.id}
                  className="flex min-h-12 items-center gap-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {tag.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {count} of {ids.length} elements
                    </p>
                  </div>
                  {count < ids.length && (
                    <ActionButton
                      size="sm"
                      variant="outline"
                      loading={false}
                      disabled={busy}
                      onClick={() => void changeTag("add", {
                        tagId: tag.id,
                        tagName: tag.name,
                      })}
                    >
                      Add to all
                    </ActionButton>
                  )}
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    loading={false}
                    disabled={busy}
                    onClick={() => void changeTag("remove", {
                      tagId: tag.id,
                      tagName: tag.name,
                    })}
                  >
                    Remove
                  </ActionButton>
                </div>
              ))}
            </div>
          )}
        </DialogBody>

        {progress && (
          <p role="status" className="text-xs text-muted-foreground">
            {progress}
          </p>
        )}

        <DialogFooter>
          <Button disabled={busy} onClick={() => setOpen(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
