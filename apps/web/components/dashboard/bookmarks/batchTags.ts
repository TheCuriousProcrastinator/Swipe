import type { ZBookmarkTags } from "@karakeep/shared/types/tags";
import { normalizeTagName } from "@karakeep/shared/utils/tag";

export function addBatchTag(
  current: ZBookmarkTags[],
  tag: { tagName: string; tagId?: string },
): ZBookmarkTags[] {
  const name = normalizeTagName(tag.tagName).trim();

  if (!name || current.some((item) => item.name === name)) {
    return current;
  }

  return [
    ...current,
    {
      id: tag.tagId ?? `batch-draft:${name}`,
      name,
      attachedBy: "human",
    },
  ];
}

export function removeBatchTag(
  current: ZBookmarkTags[],
  name: string,
): ZBookmarkTags[] {
  return current.filter((item) => item.name !== name);
}
