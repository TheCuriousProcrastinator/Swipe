import { z } from "zod";

export const collectionIconNames = ["folder", "bookmark", "megaphone", "lightbulb", "camera", "film", "palette", "pen-tool", "book-open", "newspaper", "quote", "type", "layout-grid", "globe", "music", "headphones", "coffee", "flower", "sun", "moon", "mountain", "compass", "sparkles", "heart", "package", "shopping-bag", "shirt", "armchair", "building", "layers", "archive", "star", "aperture", "image", "clapperboard", "brush", "pencil", "scissors", "shapes", "monitor", "smartphone", "plane", "map", "leaf", "cloud", "clock", "gift", "target"] as const;
export const collectionIconColors = ["mono", "terracotta", "ochre", "sage", "slate", "lavender", "rose"] as const;
export type CollectionIconName = (typeof collectionIconNames)[number];
export type CollectionIconColor = (typeof collectionIconColors)[number];
export const zSwipeCollectionIcon = z.string().regex(
  new RegExp(`^(?:${collectionIconNames.join("|")}):(?:${collectionIconColors.join("|")})(?![\\s\\S])`),
);
export function parseCollectionIcon(value: unknown) {
  if (typeof value !== "string" || !zSwipeCollectionIcon.safeParse(value).success) return null;
  const [name, color] = value.split(":") as [CollectionIconName, CollectionIconColor];
  return { name, color };
}
export function collectionIconValue(name: CollectionIconName, color: CollectionIconColor = "mono") {
  return `${name}:${color}`;
}
