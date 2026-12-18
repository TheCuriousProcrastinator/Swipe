import { normalizeTagName } from "@karakeep/shared/utils/tag";
import type { ZBookmarkTags } from "@karakeep/shared/types/tags";

export type QuickTag = { id: string; name: string };
export type TagTarget = { id: string; tags: ZBookmarkTags[] };

export const tagKey = (name: string) => normalizeTagName(name).trim().toLowerCase();

export function matchingTag(tags: readonly QuickTag[], name: string) {
  const key = tagKey(name);
  return tags.find(tag => tagKey(tag.name) === key);
}

export function tagCounts(targets: readonly TagTarget[], tag: QuickTag) {
  const matches = targets.flatMap(target => target.tags.filter(t => t.id === tag.id));
  return {
    manual: matches.filter(t => t.attachedBy === "human").length,
    legacy: matches.filter(t => t.attachedBy === "ai").length,
    missing: targets.length - matches.length,
  };
}

// Only change actual differences. Never remove or silently promote historical
// AI associations. All new associations are explicitly human.
export function tagTargets(targets: readonly TagTarget[], tag: QuickTag, action: "add" | "remove") {
  return targets.filter(target => {
    const existing = target.tags.find(t => t.id === tag.id);
    return action === "add" ? !existing : existing?.attachedBy === "human";
  }).map(target => target.id);
}

export function recentTags(previous: readonly string[], id: string) {
  return [id, ...previous.filter(value => value !== id)].slice(0, 12);
}

export function collectionTags(targets: readonly TagTarget[], excluded: ReadonlySet<string>) {
  const counts = new Map<string, { tag: QuickTag; count: number }>();
  for (const target of targets) {
    for (const tag of target.tags) {
      if (tag.attachedBy !== "human" || excluded.has(tag.id)) continue;
      counts.set(tag.id, { tag, count: (counts.get(tag.id)?.count ?? 0) + 1 });
    }
  }
  return [...counts.values()].sort((a,b) => b.count - a.count || a.tag.name.localeCompare(b.tag.name)).map(row => row.tag);
}
