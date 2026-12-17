import Link from "next/link";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import type { ZBookmarkList } from "@karakeep/shared/types/lists";
import { CollectionIcon } from "@/components/dashboard/lists/CollectionIcon";

export function canEditCollectionMembership(list: Pick<ZBookmarkList, "type" | "userRole">, demoMode: boolean) {
  return !demoMode && list.type === "manual" && (list.userRole === "owner" || list.userRole === "editor");
}

export function CollectionMembershipPill({ list, demoMode, onRemove }: {
  list: ZBookmarkList;
  demoMode: boolean;
  onRemove: () => void;
}) {
  const editable = canEditCollectionMembership(list, demoMode);
  return (
    <div className="inline-flex min-w-0 max-w-full items-center rounded-full bg-accent text-sm text-foreground">
      <Link
        href={`/dashboard/lists/${list.id}`}
        title={list.name}
        className={cn("flex h-8 min-w-0 items-center gap-1 rounded-l-full pl-3 outline-none hover:bg-accent/70 focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-11 [@media(pointer:coarse)]:h-11", editable ? "pr-1" : "rounded-r-full pr-3")}
      >
        <span aria-hidden className="shrink-0"><CollectionIcon list={list} /></span>
        <span className="truncate">{list.name}</span>
      </Link>
      {editable && (
        <button
          type="button"
          aria-label={`Remove from ${list.name}`}
          title={`Remove from ${list.name}`}
          onClick={onRemove}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-r-full text-muted-foreground outline-none hover:bg-background/60 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:size-11 [@media(pointer:coarse)]:size-11"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  );
}
