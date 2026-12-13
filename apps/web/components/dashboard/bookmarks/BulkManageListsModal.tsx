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
import { useQueryClient } from "@tanstack/react-query";

import type { ZBookmarkList } from "@karakeep/shared/types/lists";
import {
  useAddBookmarkToList,
  useBookmarkLists,
  useRemoveBookmarkFromList,
} from "@karakeep/shared-react/hooks/lists";
import { useTRPC } from "@karakeep/shared-react/trpc";

import { BookmarkListSelector } from "../lists/BookmarkListSelector";
import {
  runOrganizationBatch,
  transferToCollection,
} from "./bulkOrganization";

export default function BulkManageListsModal({
  bookmarkIds,
  open,
  setOpen,
  moveFrom,
}: {
  bookmarkIds: string[];
  open: boolean;
  setOpen: (open: boolean) => void;
  moveFrom?: ZBookmarkList;
}) {
  const api = useTRPC();
  const queryClient = useQueryClient();

  const [ids] = useState(() => [...new Set(bookmarkIds)]);
  const [source] = useState(moveFrom);
  const [target, setTarget] = useState("");
  const [mode, setMode] = useState<"add" | "move">("add");
  const [remaining, setRemaining] = useState(ids);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const running = useRef(false);

  const { data: lists } = useBookmarkLists(undefined, {
    enabled: open,
  });

  const { mutateAsync: add } = useAddBookmarkToList({ retry: false });
  const { mutateAsync: remove } =
    useRemoveBookmarkFromList({ retry: false });

  const sourceId = mode === "move" ? source?.id : undefined;

  const validTarget = lists?.data.some(
    (list) =>
      list.id === target &&
      list.type === "manual" &&
      (list.userRole === "owner" || list.userRole === "editor") &&
      list.id !== sourceId,
  );

  const complete = started && !busy && remaining.length === 0;

  async function apply() {
    if (running.current || !validTarget || !remaining.length) return;

    running.current = true;
    setBusy(true);
    setStarted(true);
    setProgress({ done: 0, total: remaining.length });

    try {
      const result = await runOrganizationBatch(
        remaining,
        (id) =>
          transferToCollection(id, target, sourceId, {
            add,
            remove,
          }),
        (done, total) => setProgress({ done, total }),
      );

      setRemaining(result.failed);
      void queryClient.invalidateQueries(
        api.bookmarks.searchBookmarks.pathFilter(),
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!running.current) setOpen(next);
      }}
    >
      <DialogContent hideCloseBtn={busy}>
        <DialogHeader>
          <DialogTitle>
            Organize {ids.length} {ids.length === 1 ? "element" : "elements"}
          </DialogTitle>
          <DialogDescription>
            Add to another collection or move from the current collection.
          </DialogDescription>
        </DialogHeader>

        {source && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={mode === "add" ? "default" : "outline"}
              disabled={started}
              onClick={() => setMode("add")}
              aria-pressed={mode === "add"}
            >
              Add
            </Button>
            <Button
              variant={mode === "move" ? "default" : "outline"}
              disabled={started}
              onClick={() => {
                setMode("move");
                if (target === source.id) setTarget("");
              }}
              aria-pressed={mode === "move"}
            >
              Move
            </Button>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          {mode === "move"
            ? `Move from ${source?.name}. Other collection memberships stay unchanged.`
            : "Existing collection memberships stay unchanged."}
        </p>

        <BookmarkListSelector
          value={target}
          onChange={setTarget}
          placeholder="Select destination collection"
          listTypes={["manual"]}
          hideBookmarkIds={sourceId ? [sourceId] : []}
          disabled={started}
        />

        {busy && (
          <div role="status" className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Processing {progress.done} of {progress.total}
            </p>
            <progress
              aria-label="Organization progress"
              value={progress.done}
              max={Math.max(progress.total, 1)}
              className="h-2 w-full accent-foreground"
            />
          </div>
        )}

        {started && !busy && (
          <div role="status" className="space-y-1 text-sm">
            <p>
              {ids.length - remaining.length} of {ids.length} completed.
            </p>
            {remaining.length > 0 && (
              <p className="text-muted-foreground">
                {remaining.length} could not be confirmed.
                Retry remaining elements. A failed move may leave an
                element in both collections.
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          {!complete && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              {started ? "Close" : "Cancel"}
            </Button>
          )}
          <ActionButton
            loading={busy}
            disabled={!complete && (!validTarget || !remaining.length)}
            onClick={() => {
              if (complete) setOpen(false);
              else void apply();
            }}
          >
            {complete
              ? "Done"
              : started
                ? `Retry ${remaining.length}`
                : mode === "move"
                  ? "Move elements"
                  : "Add to collection"}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
