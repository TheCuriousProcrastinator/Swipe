"use client";

import { useTranslation } from "@/lib/i18n/client";
import { Archive, Heart, LayoutGrid, Search } from "lucide-react";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { useBookmarkGridContext } from "@karakeep/shared-react/hooks/bookmark-grid-context";

export default function NoBookmarksBanner({
  isSearch = false,
}: {
  // Nothing matched a search, which doesn't mean there are no bookmarks
  isSearch?: boolean;
}) {
  const { t } = useTranslation();
  const grid = useBookmarkGridContext();
  const favourite = !isSearch && grid?.favourited === true;
  const archive = !isSearch && grid?.archived === true;
  const Icon = isSearch ? Search : favourite ? Heart : archive ? Archive : LayoutGrid;
  const title = isSearch ? t("search.no_results_title")
    : favourite ? t("swipe.no_favourites", { defaultValue: "No favourites yet" })
    : archive ? t("swipe.no_archived_elements", { defaultValue: "No archived elements yet" })
    : t("swipe.no_elements", { defaultValue: "No elements yet" });
  const description = isSearch ? t("search.no_results_description")
    : favourite ? t("swipe.no_favourites_description", { defaultValue: "Mark elements as favourites to find them here." })
    : archive ? t("swipe.no_archive_description", { defaultValue: "Archived elements will appear here." })
    : t("swipe.no_elements_description", { defaultValue: "Save images, websites and notes to build your library." });
  return (
    <Empty className="min-h-56 border border-solid border-border/60 bg-muted/20">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Icon /></EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
