"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { collectionIconNames, collectionIconColors, collectionIconValue, parseCollectionIcon, type CollectionIconColor } from "@karakeep/shared/swipe/collectionIcon";
import { CollectionIcon, collectionIconLabels, collectionColorLabels, collectionColorClasses, type CollectionIconData } from "./CollectionIcon";

const EmojiPicker = dynamic(async () => {
  const [{ default: data }, { default: Picker }] = await Promise.all([
    import("@emoji-mart/data"), import("@emoji-mart/react"),
  ]);
  return function EmojiPicker(props: { onEmojiSelect: (e: { native: string }) => void; theme: "light" | "dark" | "auto" }) {
    return <Picker data={data} {...props} />;
  };
}, { ssr: false });

export function CollectionIconPicker({ value, onIcon, onEmoji, onDone }: {
  value: CollectionIconData;
  onIcon: (value: string) => void;
  onEmoji: (value: string) => void;
  onDone: () => void;
}) {
  const [tab, setTab] = useState<"icons" | "emoji">("icons");
  const [query, setQuery] = useState("");
  const selected = parseCollectionIcon(value.swipeIcon);
  const [color, setColor] = useState<CollectionIconColor>(selected?.color ?? "mono");
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : resolvedTheme === "light" ? "light" : "auto";
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = collectionIconNames.filter(name => terms.every(term => `${name} ${collectionIconLabels[name]}`.toLowerCase().includes(term)));
  return <div className="w-[min(22rem,calc(100vw-3rem))] space-y-3">
    <div className="flex gap-1 rounded-md bg-muted p-1" aria-label="Icon type">
      {(["icons", "emoji"] as const).map(item => <button key={item} type="button" aria-pressed={tab === item}
        className={cn("flex-1 rounded px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === item ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground")}
        onClick={() => setTab(item)}>{item === "icons" ? "Swipe icons" : "Emoji"}</button>)}
    </div>
    {tab === "emoji" ? <div className="max-w-full overflow-x-auto" onWheel={e => e.stopPropagation()}>
      <EmojiPicker theme={theme} onEmojiSelect={e => { onEmoji(e.native); onDone(); }} />
    </div> : <>
      <Input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Search icons..." aria-label="Search icons" />
      <div className="grid max-h-56 grid-cols-8 gap-1 overflow-y-auto p-1" onWheel={e => e.stopPropagation()}>
        {matches.map(name => <button key={name} type="button" title={collectionIconLabels[name]} aria-label={collectionIconLabels[name]} aria-pressed={selected?.name === name}
          onClick={() => onIcon(collectionIconValue(name, color))}
          className={cn("flex aspect-square min-w-0 items-center justify-center rounded-md text-xl hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected?.name === name && "bg-muted ring-1 ring-foreground")}>
          <CollectionIcon list={{ swipeIcon: collectionIconValue(name, color) }} preview />
        </button>)}
        {!matches.length && <p className="col-span-8 py-4 text-center text-sm text-muted-foreground">No matching icons</p>}
      </div>
      <div className="border-t pt-3">
        <div className="mb-2 flex justify-between text-xs"><span className="font-medium">Icon color</span><span className="text-muted-foreground">{collectionColorLabels[color]}</span></div>
        <div className="flex flex-wrap gap-2">
          {collectionIconColors.map(item => <button key={item} type="button" title={collectionColorLabels[item]} aria-label={collectionColorLabels[item]} aria-pressed={color === item}
            className={cn("flex size-8 items-center justify-center rounded-full border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", color === item && "ring-1 ring-foreground ring-offset-2 ring-offset-background")}
            onClick={() => { setColor(item); if (selected) onIcon(collectionIconValue(selected.name, item)); }}>
            {item === "mono" ? <span className="size-4 rounded-full border border-foreground bg-[linear-gradient(90deg,currentColor_50%,transparent_50%)]" /> : <span className={cn("size-4 rounded-full bg-current", collectionColorClasses[item])} />}
          </button>)}
        </div>
      </div>
      <div className="flex items-center justify-between border-t pt-3">
        <div className="flex items-center gap-2 text-sm"><span className="text-xl"><CollectionIcon list={value} preview /></span>{selected ? collectionIconLabels[selected.name] : "Current emoji"}</div>
        <Button type="button" size="sm" onClick={onDone}>Done</Button>
      </div>
    </>}
  </div>;
}
