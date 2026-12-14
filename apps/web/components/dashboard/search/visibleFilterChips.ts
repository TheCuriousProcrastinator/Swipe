import { statusValue, type StatusGroup, type VisualSearchState } from "./visualSearchQuery";

const groups: StatusGroup[] = ["tags", "collections", "notes", "favorites", "archive", "links"];

export function visibleFilterChips(filters: VisualSearchState) {
  const visibleGroups = groups.filter(group => statusValue(filters, group) !== "any" && (
    group === "tags" ? filters.tags.length > 0 : group === "collections" ? filters.collections.length > 0 : true
  ));
  return {
    groups: visibleGroups,
    hasChips: Boolean(visibleGroups.length || filters.tags.length || filters.collections.length ||
      filters.date.age || filters.date.after || filters.date.before || filters.source || filters.url),
  };
}
