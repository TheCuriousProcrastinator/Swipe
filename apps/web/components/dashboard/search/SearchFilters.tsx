"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ListNamePicker } from "@/components/dashboard/lists/ListNamePicker";
import { TagNamePicker } from "@/components/dashboard/tags/TagAutocomplete";
import { useDoBookmarkSearch } from "@/lib/hooks/bookmark-search";
import { cn } from "@/lib/utils";
import {
  Archive,
  Globe,
  Image,
  LayoutGrid,
  NotebookPen,
  Star,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  readVisualSearch,
  updateVisualSearch,
  type ContentFilter,
  type QuickFilter,
  type VisualSearchAction,
} from "./visualSearchQuery";

const CONTENT_TYPES = [
  { value: "all", label: "All", Icon: LayoutGrid },
  { value: "media", label: "Media", Icon: Image },
  { value: "link", label: "Websites", Icon: Globe },
  { value: "text", label: "Text", Icon: Type },
] as const;

const QUICK_FILTERS = [
  { value: "is:fav", label: "Favorites", Icon: Star },
  { value: "has:notes", label: "Has notes", Icon: NotebookPen },
  { value: "is:archived", label: "Archived", Icon: Archive },
] as const;

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 gap-1.5 rounded-full px-3 text-sm font-medium",
        "max-sm:h-11",
        active
          ? "bg-foreground text-background hover:bg-foreground/85 hover:text-background"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export default function SearchFilters() {
  const { searchQuery, updateSearch } = useDoBookmarkSearch();
  const filters = readVisualSearch(searchQuery);

  const apply = (action: VisualSearchAction) => {
    const updated = updateSearch(
      (query) => updateVisualSearch(query, action),
    );

    if (!updated) {
      toast.error(
        "This search needs to be edited in the search box.",
      );
    }
  };

  if (!filters) {
    return (
      <div className="rounded-xl border border-border/60 px-4 py-3 text-sm text-muted-foreground">
        Advanced search is active. Edit its conditions in the search box.
      </div>
    );
  }

  const active =
    filters.type !== "all" ||
    filters.tags.length > 0 ||
    filters.collections.length > 0 ||
    filters.flags.length > 0;

  return (
    <section aria-label="Search filters" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div
          role="group"
          aria-label="Content type"
          className="flex flex-wrap items-center gap-0.5 rounded-2xl bg-muted/70 p-1"
        >
          {CONTENT_TYPES.map(({ value, label, Icon }) => (
            <FilterButton
              key={value}
              active={filters.type === value}
              onClick={() =>
                apply({ kind: "type", value: value as ContentFilter })
              }
            >
              <Icon className="size-4" />
              {label}
            </FilterButton>
          ))}
        </div>

        <div className="min-w-32">
          <TagNamePicker
            placeholder="Tags"
            selectedNames={filters.tags}
            onToggle={(value) => apply({ kind: "tag", value })}
            getTypedNameLabel={(name) => `Filter by ${name}`}
          />
        </div>

        <div className="min-w-40">
          <ListNamePicker
            placeholder="Collections"
            selectedNames={filters.collections}
            onToggle={(value) =>
              apply({ kind: "collection", value })
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-0.5">
          {QUICK_FILTERS.map(({ value, label, Icon }) => (
            <FilterButton
              key={value}
              active={filters.flags.includes(value as QuickFilter)}
              onClick={() =>
                apply({ kind: "flag", value: value as QuickFilter })
              }
            >
              <Icon className="size-4" />
              {label}
            </FilterButton>
          ))}
        </div>

        {active && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => apply({ kind: "clear" })}
          >
            Clear filters
          </Button>
        )}
      </div>

      {(filters.tags.length > 0 ||
        filters.collections.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.tags.map((value) => (
            <Button
              key={`tag:${value}`}
              variant="secondary"
              size="sm"
              className="h-8 max-w-full rounded-full font-normal max-sm:h-11"
              aria-label={`Remove tag filter ${value}`}
              onClick={() => apply({ kind: "tag", value })}
            >
              <span className="truncate">#{value}</span>
              <X className="size-3.5 shrink-0" />
            </Button>
          ))}
          {filters.collections.map((value) => (
            <Button
              key={`collection:${value}`}
              variant="secondary"
              size="sm"
              className="h-8 max-w-full rounded-full font-normal max-sm:h-11"
              aria-label={`Remove collection filter ${value}`}
              onClick={() =>
                apply({ kind: "collection", value })
              }
            >
              <span className="truncate">Collection: {value}</span>
              <X className="size-3.5 shrink-0" />
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}
