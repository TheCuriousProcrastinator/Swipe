import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useClientConfig } from "@/lib/clientConfig";
import { useSortOrderStore } from "@/lib/store/useSortOrderStore";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import type { ZBookmarkSearchMode } from "@karakeep/shared/types/bookmarks";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { parseSearchQuery } from "@karakeep/shared/searchQueryParser";

import { useInSearchPageStore } from "../store/useInSearchPageStore";

const DEFAULT_SEARCH_MODE: ZBookmarkSearchMode = "fts";
// Semantic searches embed the query, so wait for a pause in typing.
const SEARCH_DEBOUNCE_MS: Record<ZBookmarkSearchMode, number> = {
  fts: 10,
  semantic: 300,
  hybrid: 300,
};

export const SEARCH_INPUT_SYNC_EVENT = "swipe:search-input-sync";

let pendingSearch: {
  owner: symbol;
  query: string;
  timer: ReturnType<typeof setTimeout>;
} | null = null;

function cancelPendingSearch(owner?: symbol) {
  if (!pendingSearch || (owner && pendingSearch.owner !== owner)) {
    return;
  }

  clearTimeout(pendingSearch.timer);
  pendingSearch = null;
}

export function hasPendingSearch() {
  return pendingSearch !== null;
}

function parseSearchMode(value: string | null, fallback: ZBookmarkSearchMode = DEFAULT_SEARCH_MODE): ZBookmarkSearchMode {
  if (value === "fts" || value === "semantic" || value === "hybrid") {
    return value;
  }
  return fallback;
}

function buildSearchHref(query: string, mode: ZBookmarkSearchMode) {
  const params = new URLSearchParams();
  if (query) {
    params.set("q", query);
  }
  params.set("mode", mode);
  const queryString = params.toString();
  return `/dashboard/search${queryString ? `?${queryString}` : ""}`;
}

export function useBookmarkSearchState() {
  const { semanticSearchEnabled, swipeLocalSemanticEnabled } = useClientConfig().search;
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q") ?? "";
  const searchMode = parseSearchMode(searchParams.get("mode"), swipeLocalSemanticEnabled ? "hybrid" : "fts");
  const pathname = usePathname();
  const lastSearch = useRef({ searchQuery, searchMode });

  // Only update the effective search state when on the search page.
  // This prevents the query or mode from resetting when intercepting routes
  // change the URL (e.g., opening a bookmark preview dialog).
  if (pathname.startsWith("/dashboard/search")) {
    lastSearch.current = { searchQuery, searchMode };
  }

  const effectiveSearch = lastSearch.current;
  const parsed = useMemo(
    () => parseSearchQuery(effectiveSearch.searchQuery),
    [effectiveSearch.searchQuery],
  );
  const selectedSearchMode = semanticSearchEnabled
    ? effectiveSearch.searchMode
    : DEFAULT_SEARCH_MODE;

  // A query with no text (e.g. one made up entirely of qualifiers like
  // `is:fav`) has nothing to embed, so it can only be served by full-text
  // search. Keep the selected mode around for the UI, but search with fts.
  const hasQueryText = parsed.text.trim().length > 0;

  return {
    searchQuery: effectiveSearch.searchQuery,
    searchMode: selectedSearchMode,
    effectiveSearchMode: hasQueryText
      ? selectedSearchMode
      : DEFAULT_SEARCH_MODE,
    parsedSearchQuery: parsed,
  };
}

export function useDoBookmarkSearch() {
  const router = useRouter();
  const { searchQuery, searchMode } = useBookmarkSearchState();
  const isInSearchPage = useInSearchPageStore((val) => val.inSearchPage);
  const owner = useRef(Symbol("search-input"));

  useEffect(() => {
    const currentOwner = owner.current;
    return () => cancelPendingSearch(currentOwner);
  }, []);

  const navigateToSearch = useCallback(
    (query: string, mode: ZBookmarkSearchMode) => {
      const href = buildSearchHref(query, mode);

      // The search page is client-rendered. Updating its query parameters
      // does not require another server-rendered route navigation.
      if (window.location.pathname === "/dashboard/search") {
        window.history.replaceState(null, "", href);
      } else {
        router.replace(href);
      }
    },
    [router],
  );

  const doSearch = useCallback(
    (val: string) => {
      // A search run straight away, such as a recent one, replaces any that's
      // still waiting for typing to stop.
      cancelPendingSearch();
      navigateToSearch(val, searchMode);
    },
    [navigateToSearch, searchMode],
  );

  const debounceSearch = useCallback(
    (val: string) => {
      cancelPendingSearch();

      const timer = setTimeout(() => {
        doSearch(val);
      }, SEARCH_DEBOUNCE_MS[searchMode]);

      pendingSearch = {
        owner: owner.current,
        query: val,
        timer,
      };
    },
    [doSearch, searchMode],
  );

  const setSearchMode = useCallback(
    (mode: ZBookmarkSearchMode, query = searchQuery) => {
      cancelPendingSearch();
      navigateToSearch(query, mode);
    },
    [navigateToSearch, searchQuery],
  );

  const updateSearch = useCallback(
    (transform: (query: string) => string | null) => {
      if (window.location.pathname !== "/dashboard/search") {
        return false;
      }

      const currentUrl = new URLSearchParams(window.location.search);
      const current = pendingSearch?.query ?? currentUrl.get("q") ?? "";
      const next = transform(current);

      if (next === null) return false;

      cancelPendingSearch();

      const mode = currentUrl.has("mode")
        ? parseSearchMode(currentUrl.get("mode"))
        : searchMode;

      navigateToSearch(next, mode);

      window.dispatchEvent(
        new CustomEvent(SEARCH_INPUT_SYNC_EVENT, { detail: next }),
      );

      return true;
    },
    [navigateToSearch, searchMode],
  );

  return {
    doSearch,
    updateSearch,
    debounceSearch,
    setSearchMode,
    searchQuery,
    searchMode,
    isInSearchPage,
  };
}

export function useBookmarkSearch() {
  const api = useTRPC();
  const { searchQuery, effectiveSearchMode } = useBookmarkSearchState();
  const sortOrder = useSortOrderStore((state) => state.sortOrder);
  const effectiveSortOrder =
    effectiveSearchMode === "fts" ? sortOrder : ("relevance" as const);

  const {
    data,
    isPending,
    isPlaceholderData,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery(
    api.bookmarks.searchBookmarks.infiniteQueryOptions(
      {
        text: searchQuery,
        searchMode: effectiveSearchMode,
        sortOrder: effectiveSortOrder,
      },
      {
        placeholderData: keepPreviousData,
        gcTime: 0,
        initialCursor: null,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
      },
    ),
  );

  return {
    error,
    data,
    isPending,
    isPlaceholderData,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  };
}
