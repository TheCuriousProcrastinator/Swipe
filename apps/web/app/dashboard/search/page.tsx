"use client";

import { Suspense, useEffect, useMemo } from "react";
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
    <div className="flex flex-col gap-5">
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Search
        </h1>

        <SearchFilters />
        {!loading && data?.pages.some(page => page.semanticDegraded) && <p role="status" className="text-xs text-muted-foreground">Local semantic search temporarily unavailable. Showing keyword results.</p>}

        <p
          role="status"
          aria-live="polite"
          className="text-[11px] text-muted-foreground/80"
        >
          {loading
            ? "Searching..."
            : hasNextPage
              ? `${bookmarks.length} loaded`
              : `${bookmarks.length} ${bookmarks.length === 1 ? "result" : "results"}`}
        </p>
      </div>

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
