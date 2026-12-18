"use client";
import { useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { Tag } from "lucide-react";
import type { ZBookmark } from "@karakeep/shared/types/bookmarks";
import { CARD_ICON_BUTTON_CLASS } from "./icons";
import QuickTagPicker from "./QuickTagPicker";

export default function QuickTagButton({ bookmark, className }: {
  bookmark: ZBookmark; className?: string;
}) {
  const api = useTRPC();
  const client = useQueryClient();
  const prefetch = () => {
    void client.prefetchQuery(api.bookmarks.getBookmark.queryOptions({bookmarkId:bookmark.id},{staleTime:15000}));
    void client.prefetchQuery(api.tags.list.queryOptions({sortBy:"name"},{staleTime:15000}));
  };
  const [open,setOpen] = useState(false);
  const busy = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  return (
    <Popover open={open} onOpenChange={next=>{if (!busy.current) setOpen(next);}} modal={false}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="none" tabIndex={-1} data-swipe-quick-tag-trigger aria-label="Quick tags" title="Quick tags (T)"
          className={cn(CARD_ICON_BUTTON_CLASS,className)}
          onPointerEnter={prefetch} onFocus={prefetch}
          onClick={e=>{e.stopPropagation();prefetch();}}>
          <Tag className="size-4" aria-hidden/>
        </Button>
      </PopoverTrigger>
      <PopoverContent ref={content} align="end" sideOffset={6} className="z-[90] w-80 max-w-[calc(100vw-24px)] p-3 duration-[120ms] ease-out motion-reduce:animate-none"
        onOpenAutoFocus={e=>{e.preventDefault();content.current?.querySelector("input")?.focus();}}
        onClick={e=>e.stopPropagation()}>
        <p className="mb-2 text-sm font-semibold">Tags</p>
        {<QuickTagPicker bookmarkIds={[bookmark.id]} onBusyChange={next=>{busy.current=next;}}/>}
      </PopoverContent>
    </Popover>
  );
}
