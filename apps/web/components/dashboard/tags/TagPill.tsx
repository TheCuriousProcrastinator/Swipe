import React, { useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { useDragAndDrop } from "@/lib/drag-and-drop";
import { cn } from "@/lib/utils";
import { MoreHorizontal } from "lucide-react";
import Draggable from "react-draggable";

import { useMergeTag } from "@karakeep/shared-react/hooks/tags";

import { TagOptions } from "./TagOptions";

export const TagPill = React.memo(function TagPill({
  id,
  name,
  count,
  isDraggable,
}: {
  id: string;
  name: string;
  count: number;
  isDraggable: boolean;
}) {
  const draggableRef = useRef<HTMLDivElement>(null);

  const { mutate: mergeTag } = useMergeTag({
    onSuccess: () => {
      toast({
        description: "Tags have been merged!",
      });
    },
    onError: (e) => {
      if (e.data?.code == "BAD_REQUEST") {
        if (e.data.zodError) {
          toast({
            variant: "destructive",
            description: Object.values(e.data.zodError.fieldErrors)
              .flat()
              .join("\n"),
          });
        } else {
          toast({
            variant: "destructive",
            description: e.message,
          });
        }
      } else {
        toast({
          variant: "destructive",
          title: "Something went wrong",
        });
      }
    },
  });

  const dragAndDropFunction = useDragAndDrop(
    "data-id",
    (dragTargetId: string) => {
      mergeTag({
        fromTagIds: [id],
        intoTagId: dragTargetId,
      });
    },
  );

  const pill = (
    <div
      className="group relative flex max-w-full"
      ref={draggableRef}
    >
      <Link
        className={cn(
          "inline-flex min-w-0 items-center gap-2 border border-border bg-secondary/60 py-1 pl-3 pr-1 text-sm font-medium text-foreground transition-colors hover:border-foreground/15 hover:bg-secondary dark:border-white/[0.06] dark:bg-white/[0.04] dark:hover:border-white/[0.12] dark:hover:bg-white/[0.08]",
          isDraggable ? "rounded-full" : "min-h-9 rounded-l-full border-r-0 max-sm:min-h-11",
        )}
        href={`/dashboard/tags/${id}`}
        data-id={id}
        draggable={false}
        prefetch={false}
      >
        <span className="truncate" title={name}>{name}</span>
        <span className="min-w-6 rounded-full bg-background px-1.5 py-0.5 text-center text-xs tabular-nums text-muted-foreground transition-colors group-hover:text-foreground dark:bg-white/[0.06]">
          {count}
        </span>
      </Link>

      {!isDraggable && (
        <TagOptions
          tag={{ id, name, numBookmarks: count }}
          includeArchived={false}
        >
          <Button
            type="button"
            size="none"
            variant="ghost"
            className="w-8 shrink-0 self-stretch rounded-l-none rounded-r-full border border-l-0 border-border bg-secondary/60 p-0 text-muted-foreground hover:bg-secondary hover:text-foreground dark:border-white/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] max-sm:w-11"
            aria-label={`Options for ${name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </TagOptions>
      )}
    </div>
  );
  if (!isDraggable) {
    return pill;
  }
  return (
    <Draggable
      key={id}
      axis="both"
      onStart={dragAndDropFunction.handleDragStart}
      onStop={dragAndDropFunction.handleDragEnd}
      disabled={!isDraggable}
      defaultClassNameDragging={"position-relative z-10 pointer-events-none"}
      position={{ x: 0, y: 0 }}
      nodeRef={draggableRef}
    >
      {pill}
    </Draggable>
  );
});
