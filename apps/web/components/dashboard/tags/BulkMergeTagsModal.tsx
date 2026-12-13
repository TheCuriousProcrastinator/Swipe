"use client";

import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useMergeTag } from "@karakeep/shared-react/hooks/tags";
import { useTRPC } from "@karakeep/shared-react/trpc";

import { TagAutocomplete } from "./TagAutocomplete";

export default function BulkMergeTagsModal({
  selectedIds,
  setOpen,
  onMerged,
}: {
  selectedIds: string[];
  setOpen: (open: boolean) => void;
  onMerged: () => void;
}) {
  const api = useTRPC();
  const queryClient = useQueryClient();
  const [ids] = useState(() => [...new Set(selectedIds)]);
  const [targetId, setTargetId] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const { data: sourceData } = useQuery(
    api.tags.list.queryOptions({ ids }),
  );

  const { data: target } = useQuery(
    api.tags.get.queryOptions(
      { tagId: targetId },
      { enabled: !!targetId },
    ),
  );

  const sources = (sourceData?.tags ?? []).filter(
    (tag) => tag.id !== targetId,
  );

  const sourceIds = ids.filter((id) => id !== targetId);

  const ready =
    !!targetId &&
    target?.id === targetId &&
    sourceIds.length > 0 &&
    sourceIds.every(
      (id) => sources.some((tag) => tag.id === id),
    );

  const { mutateAsync } = useMergeTag({ retry: false });

  async function merge() {
    if (running.current || !ready) return;

    running.current = true;
    setBusy(true);

    try {
      const result = await mutateAsync({
        fromTagIds: sourceIds,
        intoTagId: targetId,
      });

      void queryClient.invalidateQueries(
        api.bookmarks.getBookmarks.pathFilter(),
      );

      void queryClient.invalidateQueries(
        api.bookmarks.searchBookmarks.pathFilter(),
      );

      toast.success(
        `${result.deletedTags.length} tags merged into ${target?.name}.`,
      );

      onMerged();
      setOpen(false);
    } catch {
      toast.error(
        "Merge could not be confirmed. Refresh the tag library before retrying.",
      );
      setOpen(false);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!running.current) setOpen(next);
      }}
    >
      <DialogContent hideCloseBtn={busy}>
        <DialogHeader>
          <DialogTitle>Merge tags</DialogTitle>
          <DialogDescription>
            Combine selected tags into one existing tag.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-sm font-medium">
            Destination tag
          </p>

          {busy ? (
            <p className="text-sm">{target?.name}</p>
          ) : (
            <TagAutocomplete
              tagId={targetId}
              onChange={setTargetId}
              className="w-full"
            />
          )}
        </div>

        {sourceData && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Tags to be merged
            </p>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-auto">
              {sources.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full bg-muted px-3 py-1 text-sm"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          Elements retain the destination tag. Source tags are deleted.
          Smart collections referencing old tag names may need to be updated.
          This merge cannot be undone automatically.
        </p>

        <DialogFooter>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>

          <ActionButton
            loading={busy}
            disabled={!ready}
            onClick={() => void merge()}
          >
            Merge {sourceIds.length} tags
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
