"use client";

import { Suspense, useEffect, useMemo } from "react";
import GlobalActions from "@/components/dashboard/GlobalActions";
import { PageHeader } from "@/components/ui/page-header";
import SearchFilters from "@/components/dashboard/search/SearchFilters";
import BookmarksGrid from "@/components/dashboard/bookmarks/BookmarksGrid";
import BookmarksGridSkeleton from "@/components/dashboard/bookmarks/BookmarksGridSkeleton";
import { useBookmarkSearch } from "@/lib/hooks/bookmark-search";
import { useInSearchPageStore } from "@/lib/store/useInSearchPageStore";
import { useSortOrderStore } from "@/lib/store/useSortOrderStore";

function SearchComp() {
  const {
    data,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = useBookmarkSearch();

  const bookmarks = useMemo(
    () => data?.pages.flatMap((page) => page.bookmarks) ?? [],
    [data],
  );

  const loading = !data || isPlaceholderData;

  const { setInSearchPage } = useInSearchPageStore();

  const { setSortOrder } = useSortOrderStore();

  useEffect(() => {
    // Search results start out ordered by relevance. The sort toggle only
    // changes this store while on the search page.
    setSortOrder("relevance");
  }, [setSortOrder]);

  useEffect(() => {
    setInSearchPage(true);
    return () => setInSearchPage(false);
  }, [setInSearchPage]);

  if (error) {
    throw error;
  }

  return (
    <div className="flex flex-col gap-4">
      <SearchFilters heading={<PageHeader title="Search" meta={
          <span role="status" aria-live="polite" className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {loading ? "Searching..." : hasNextPage ? `${bookmarks.length} loaded` : `${bookmarks.length} ${bookmarks.length === 1 ? "result" : "results"}`}
          </span>
        } />} actions={<GlobalActions search />} />
        {!loading && data?.pages.some(page => page.semanticDegraded) && <p role="status" className="text-xs text-muted-foreground">Local semantic search temporarily unavailable. Showing keyword results.</p>}

      {!loading ? (
        <BookmarksGrid
          hasNextPage={hasNextPage}
          fetchNextPage={fetchNextPage}
          isFetchingNextPage={isFetchingNextPage}
          bookmarks={bookmarks}
          isSearch
        />
      ) : (
        <BookmarksGridSkeleton />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchComp />
    </Suspense>
  );
}
