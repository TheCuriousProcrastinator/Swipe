"use client";

import BulkBookmarksAction from "@/components/dashboard/BulkBookmarksAction";
import SortOrderToggle from "@/components/dashboard/SortOrderToggle";
import ViewOptions from "@/components/dashboard/ViewOptions";
import { useInBookmarkGridStore } from "@/lib/store/useInBookmarkGridStore";

export default function GlobalActions({ search = false }: { search?: boolean } = {}) {
  const inBookmarkGrid = useInBookmarkGridStore(
    (state) => state.inBookmarkGrid,
  );
  if (!inBookmarkGrid && !search) return null;
  return (
    <div role="toolbar" aria-label="Element view controls" className="flex min-h-10 shrink-0 items-center gap-0.5 [&_button]:size-9 [&_button]:p-0 max-sm:[&_button]:size-11">
      {inBookmarkGrid ? <BulkBookmarksAction /> : <span aria-hidden className="size-9 max-sm:size-11" />}
      <SortOrderToggle search={search} />
      <ViewOptions showThemeOptions={false} />
    </div>
  );
}
