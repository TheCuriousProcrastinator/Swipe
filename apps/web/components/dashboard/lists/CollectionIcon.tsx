"use client";

import { Fragment } from "react";
import { Folder, Bookmark, Megaphone, Lightbulb, Camera, Film, Palette, PenTool, BookOpen, Newspaper, Quote, Type, LayoutGrid, Globe, Music, Headphones, Coffee, Flower2, Sun, Moon, Mountain, Compass, Sparkles, Heart, Package, ShoppingBag, Shirt, Armchair, Building2, Layers, Archive, Star, Aperture, Image, Clapperboard, Brush, Pencil, Scissors, Shapes, Monitor, Smartphone, Plane, Map, Leaf, Cloud, Clock, Gift, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseCollectionIcon, type CollectionIconColor, type CollectionIconName } from "@karakeep/shared/swipe/collectionIcon";
import { useCollectionIconMode } from "@/lib/collectionIconMode";

const iconMap: Record<CollectionIconName, LucideIcon> = {
  "folder": Folder,
  "bookmark": Bookmark,
  "megaphone": Megaphone,
  "lightbulb": Lightbulb,
  "camera": Camera,
  "film": Film,
  "palette": Palette,
  "pen-tool": PenTool,
  "book-open": BookOpen,
  "newspaper": Newspaper,
  "quote": Quote,
  "type": Type,
  "layout-grid": LayoutGrid,
  "globe": Globe,
  "music": Music,
  "headphones": Headphones,
  "coffee": Coffee,
  "flower": Flower2,
  "sun": Sun,
  "moon": Moon,
  "mountain": Mountain,
  "compass": Compass,
  "sparkles": Sparkles,
  "heart": Heart,
  "package": Package,
  "shopping-bag": ShoppingBag,
  "shirt": Shirt,
  "armchair": Armchair,
  "building": Building2,
  "layers": Layers,
  "archive": Archive,
  "star": Star,
  "aperture": Aperture,
  "image": Image,
  "clapperboard": Clapperboard,
  "brush": Brush,
  "pencil": Pencil,
  "scissors": Scissors,
  "shapes": Shapes,
  "monitor": Monitor,
  "smartphone": Smartphone,
  "plane": Plane,
  "map": Map,
  "leaf": Leaf,
  "cloud": Cloud,
  "clock": Clock,
  "gift": Gift,
  "target": Target,
};
export const collectionIconLabels: Record<CollectionIconName, string> = {"folder": "Folder", "bookmark": "Bookmark", "megaphone": "Advertising", "lightbulb": "Ideas", "camera": "Photography", "film": "Film", "palette": "Palette", "pen-tool": "Design", "book-open": "Books", "newspaper": "Newspaper", "quote": "Quotes", "type": "Typography", "layout-grid": "Layout", "globe": "Web", "music": "Music", "headphones": "Audio", "coffee": "Coffee", "flower": "Flowers", "sun": "Sun", "moon": "Moon", "mountain": "Mountains", "compass": "Discovery", "sparkles": "Inspiration", "heart": "Favorites", "package": "Packaging", "shopping-bag": "Shopping", "shirt": "Fashion", "armchair": "Interiors", "building": "Architecture", "layers": "Layers", "archive": "Archive", "star": "Star", "aperture": "Lens", "image": "Images", "clapperboard": "Video", "brush": "Art", "pencil": "Writing", "scissors": "Craft", "shapes": "Shapes", "monitor": "Desktop", "smartphone": "Mobile", "plane": "Travel", "map": "Map", "leaf": "Nature", "cloud": "Cloud", "clock": "Time", "gift": "Gifts", "target": "Goals"};
export const collectionColorLabels: Record<CollectionIconColor, string> = {
  mono: "Monochrome", terracotta: "Terracotta", ochre: "Ochre", sage: "Sage",
  slate: "Slate blue", lavender: "Lavender", rose: "Dusty rose",
};
// Literal class names are intentionally present for Tailwind's production scanner.
export const collectionColorClasses: Record<CollectionIconColor, string> = {
  mono: "text-current",
  terracotta: "text-[#99503b] dark:text-[#e2a28c]",
  ochre: "text-[#856423] dark:text-[#d9bc76]",
  sage: "text-[#536f46] dark:text-[#a7be96]",
  slate: "text-[#466d80] dark:text-[#91b8cb]",
  lavender: "text-[#745985] dark:text-[#bba5cd]",
  rose: "text-[#93556a] dark:text-[#dca4b2]",
};
export type CollectionIconData = { icon?: string; swipeIcon?: string | null };
export function CollectionIcon({ list, preview = false, className }: { list: CollectionIconData; preview?: boolean; className?: string }) {
  const mode = useCollectionIconMode();
  const parsed = parseCollectionIcon(list.swipeIcon);
  if (!parsed) return <span aria-hidden className={className}>{list.icon ?? "📁"}</span>;
  const Glyph = iconMap[parsed.name];
  const color = !preview && mode === "monochrome" ? "mono" : parsed.color;
  return <Glyph aria-hidden="true" focusable="false" strokeWidth={1.8}
    data-swipe-collection-icon={parsed.name} data-swipe-icon-color={color}
    className={cn("inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]", collectionColorClasses[color], className)} />;
}
export function CollectionIconPath({ path }: { path: (CollectionIconData & { id: string; name: string })[] }) {
  return <span className="min-w-0 truncate">{path.map((list, i) => <Fragment key={list.id}>
    {i > 0 && <span className="text-muted-foreground"> / </span>}
    <CollectionIcon list={list} /> {list.name}
  </Fragment>)}</span>;
}
