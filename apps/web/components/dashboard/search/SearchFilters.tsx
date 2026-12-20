"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FilterSegments, filterFieldClass, filterPanelClass, filterTriggerClass } from "./SearchFilterAppearance";
import { ListNamePicker } from "@/components/dashboard/lists/ListNamePicker";
import { TagNamePicker } from "@/components/dashboard/tags/TagAutocomplete";
import { useDoBookmarkSearch } from "@/lib/hooks/bookmark-search";
import ContextualHeader from "../header/ContextualHeader";
import { cn } from "@/lib/utils";
import { Archive, CalendarDays, Globe, Image, LayoutGrid, Link2, NotebookPen, SlidersHorizontal, Star, Type, X } from "lucide-react";
import { toast } from "sonner";
import { zBookmarkSourceSchema } from "@karakeep/shared/types/bookmarks";
import { readVisualSearch, updateVisualSearch, statusValue, STATUS_LABELS, DATE_PRESETS, dateLabel,
  type ContentFilter, type StatusGroup, type StatusValue, type VisualSearchAction, type VisualSearchState } from "./visualSearchQuery";

import { visibleFilterChips } from "./visibleFilterChips";

const CONTENT_TYPES = [
  { value: "all", label: "All", Icon: LayoutGrid },
  { value: "media", label: "Media", Icon: Image },
  { value: "video", label: "Videos", Icon: Image },
  { value: "font", label: "Fonts", Icon: Type },
  { value: "link", label: "Websites", Icon: Globe },
  { value: "text", label: "Text", Icon: Type },
] as const;
const STATUS_VALUES = ["any", "yes", "no"] as const;
const MORE_GROUPS = ["notes", "favorites", "archive", "links"] as const;
const GROUP_LABELS = { notes: "Notes", favorites: "Favorites", archive: "Archive", links: "Link status" };
const SOURCE_LABELS: Record<string,string> = { web: "Web app", extension: "Browser extension", mobile: "Mobile", api: "API", cli: "Command line", singlefile: "SingleFile", rss: "RSS", import: "Import" };

function FilterButton({ active, children, onClick }: {active: boolean; children: ReactNode; onClick:()=>void}) {
  return <Button type="button" variant="none" size="sm" aria-pressed={active}
    className={cn("h-8 shrink-0 gap-1.5 rounded-md px-3 text-sm font-medium max-sm:h-10", active ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
    onClick={onClick}>{children}</Button>;
}
function Chip({ children, onRemove }: {children: string; onRemove:()=>void}) {
  return <Button type="button" variant="secondary" size="sm" className="h-8 max-w-full rounded-full font-normal max-sm:h-11" aria-label={`Remove filter ${children}`} onClick={onRemove}>
    <span className="truncate">{children}</span><X className="size-3.5 shrink-0" />
  </Button>;
}
const compactField = filterFieldClass;
const GROUP_ICONS = { notes: NotebookPen, favorites: Star, archive: Archive, links: Link2 };
const SHORT_STATUS_LABELS = {
  notes: { any: "Any", yes: "With", no: "Without" },
  favorites: { any: "Any", yes: "Yes", no: "No" },
  archive: { any: "All", yes: "Archived", no: "Active" },
  links: { any: "Any", yes: "Broken", no: "Working" },
};

function DateControls({filters,apply}: {filters:VisualSearchState;apply:(action:VisualSearchAction)=>void}) {
  const today=new Date().toISOString().slice(0,10);
  const dateChoice=filters.date.age??(filters.date.after===today&&filters.date.before===today?"today":filters.date.after||filters.date.before?"range":"");
  const [custom,setCustom]=useState(dateChoice==="range");
  return <div className="space-y-2">
    <label className="flex min-h-8 items-center justify-between gap-2 text-[13px] font-medium">
      <span className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-muted-foreground"/>Date added</span>
      <select aria-label="Date added" className={cn(compactField,"w-[184px] max-w-[55%]")} value={custom?"range":dateChoice} onChange={e=>{
        const value=e.currentTarget.value;
        setCustom(value==="range");
        if(value==="today") {const day=new Date().toISOString().slice(0,10);apply({kind:"date",value:{after:day,before:day}});}
        else if(value!=="range") apply({kind:"date",value:value?{age:value}:{}});
      }}><option value="">Any time</option><option value="today">Today (UTC)</option>{DATE_PRESETS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}<option value="range">Custom range</option></select>
    </label>
    {custom&&<form className="space-y-2 rounded-md bg-muted/30 p-2" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);apply({kind:"date",value:{after:String(data.get("after")||""),before:String(data.get("before")||"")}});}}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-xs text-muted-foreground"><span>From (UTC)</span><input name="after" type="date" defaultValue={filters.date.after??""} className={cn(compactField,"w-full")}/></label>
        <label className="min-w-0 space-y-1 text-xs text-muted-foreground"><span>Through (UTC)</span><input name="before" type="date" defaultValue={filters.date.before??""} className={cn(compactField,"w-full")}/></label>
      </div>
      <Button type="submit" variant="secondary" size="sm" className="h-7 w-full text-xs">Apply range</Button>
    </form>}
  </div>;
}

function MoreFilters({filters,apply,onReset}: {filters:VisualSearchState;apply:(action:VisualSearchAction)=>void;onReset:()=>void}) {
  const count=MORE_GROUPS.filter(g=>statusValue(filters,g)!=="any").length + Number(!!(filters.date.age||filters.date.after||filters.date.before)) + Number(!!filters.source) + Number(!!filters.url);
  return <Popover>
    <PopoverTrigger asChild><Button type="button" variant="outline" className={cn(filterTriggerClass,"gap-2",count>0&&"border-ring bg-muted text-foreground")}><SlidersHorizontal className="size-4"/> Filters{count>0?` (${count})`:""}</Button></PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} collisionPadding={12} className={cn(filterPanelClass,"sidebar-scrollbar max-h-[min(75dvh,var(--radix-popover-content-available-height))] w-[360px] max-w-[calc(100vw-1.5rem)] overflow-y-auto p-3")} onWheel={e=>e.stopPropagation()}>
      <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2">
        <span className="text-sm font-semibold">Filters</span>
        <Button type="button" variant="ghost" size="sm" disabled={!count} onClick={onReset} className="h-7 px-2 text-xs text-muted-foreground">Reset</Button>
      </div>
      <div className="space-y-1">
        {MORE_GROUPS.map(group=>{const Icon=GROUP_ICONS[group]; const selected=statusValue(filters,group);return <div key={group} className="flex min-h-9 flex-wrap items-center justify-between gap-1.5">
          <span className="flex items-center gap-2 text-[13px] font-medium"><Icon className="size-4 shrink-0 text-muted-foreground"/>{GROUP_LABELS[group]}</span>
          <FilterSegments label={GROUP_LABELS[group]} className="w-[184px] max-w-full shrink-0" choices={STATUS_VALUES.map(value => ({
            label: `${GROUP_LABELS[group]}: ${STATUS_LABELS[group][value]}`,
            shortLabel: SHORT_STATUS_LABELS[group][value], selected: selected===value,
            onSelect: () => apply({kind:"status",group,value}),
          }))}/>
        </div>;})}
      </div>
      <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
        <DateControls key={JSON.stringify(filters.date)} filters={filters} apply={apply}/>
        <label className="flex min-h-8 items-center justify-between gap-2 text-[13px] font-medium"><span className="flex items-center gap-2"><Globe className="size-4 shrink-0 text-muted-foreground"/>Capture source</span><select aria-label="Capture source" className={cn(compactField,"w-[184px] max-w-[55%]")} value={filters.source} onChange={e=>apply({kind:"source",value:e.currentTarget.value})}>
          <option value="">Any source</option>{zBookmarkSourceSchema.options.map(source=><option key={source} value={source}>{SOURCE_LABELS[source]??source}</option>)}
        </select></label>
        <form key={filters.url} className="flex min-h-8 flex-wrap items-center justify-between gap-2" onSubmit={e=>{e.preventDefault();apply({kind:"url",value:String(new FormData(e.currentTarget).get("url")||"")});}}>
          <label htmlFor="swipe-url-filter" className="flex items-center gap-2 text-[13px] font-medium"><Link2 className="size-4 shrink-0 text-muted-foreground"/>URL contains</label>
          <div className="flex min-w-0 flex-1 basis-40 items-center gap-1.5"><input id="swipe-url-filter" name="url" defaultValue={filters.url} placeholder="instagram.com" className={cn(compactField,"w-full flex-1")}/><Button type="submit" variant="ghost" size="sm" className="h-8 shrink-0 px-2 text-xs">Apply</Button></div>
        </form>
      </div>
    </PopoverContent>
  </Popover>;
}
function SearchHeaderRow({ heading, actions, children }: { heading: ReactNode; actions: ReactNode; children?: ReactNode }) {
  return <ContextualHeader inlineSearch>
    <div className="grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
      <div className="col-start-1 row-start-1 min-w-0">{heading}</div>
      {children && <div className="col-span-2 row-start-2 min-w-0 xl:col-span-1 xl:col-start-2 xl:row-start-1">{children}</div>}
      <div className="col-start-2 row-start-1 justify-self-end xl:col-start-3">{actions}</div>
    </div>
  </ContextualHeader>;
}

export default function SearchFilters({ heading, actions }: { heading: ReactNode; actions: ReactNode }) {
  const {searchQuery,updateSearch}=useDoBookmarkSearch();
  const filters=readVisualSearch(searchQuery);
  const apply=(action:VisualSearchAction)=>{
    if (!updateSearch(query=>updateVisualSearch(query,action))) toast.error("This filter cannot be applied. Check the search query or filter value.");
  };
  const resetMore=()=>{
    const actions: VisualSearchAction[]=[...MORE_GROUPS.map(group=>({kind:"status" as const,group,value:"any" as const})),{kind:"date",value:{}},{kind:"source",value:""},{kind:"url",value:""}];
    if(!updateSearch(query=>actions.reduce<string|null>((current,action)=>current===null?null:updateVisualSearch(current,action),query))) toast.error("These filters could not be reset.");
  };
  if(!filters) return <>
    <SearchHeaderRow heading={heading} actions={actions} />
    <div className="rounded-lg border border-border/60 px-3 py-2 text-sm text-muted-foreground">Advanced search is active. Edit its conditions in the search box.</div>
  </>;
  const active=filters.terms.some(term=>!!term.filter);
  const statusChoices=(group:"tags"|"collections")=>STATUS_VALUES.map(value=>({label:STATUS_LABELS[group][value], shortLabel: group==="tags" ? ({any:"Any",yes:"Tagged",no:"Untagged"})[value] : ({any:"Any",yes:"Collected",no:"Uncollected"})[value], selected:statusValue(filters,group)===value && (group==="tags"?filters.tags.length:filters.collections.length)===0, onSelect:()=>apply({kind:"status",group,value})}));
  const tagStatus=statusValue(filters,"tags"), collectionStatus=statusValue(filters,"collections");
  const labelFor=(group:"tags"|"collections", names:string[], value:StatusValue)=> names.length ? `${group==="tags"?"Tags":"Collections"} (${names.length})` : value==="any" ? (group==="tags"?"Tags":"Collections") : STATUS_LABELS[group][value];
  const { groups, hasChips } = visibleFilterChips(filters);
  return <>
    <SearchHeaderRow heading={heading} actions={actions}>
    <section aria-label="Search filters" className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div role="group" aria-label="Content type" className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-muted/70 p-0.5 dark:border-[#303030] dark:bg-[#1c1c1c]">
        {CONTENT_TYPES.map(({value,label,Icon})=><FilterButton key={value} active={filters.type===value} onClick={()=>apply({kind:"type",value:value as ContentFilter})}><Icon className="size-4"/>{label}</FilterButton>)}
      </div>
      <div className="min-w-28"><TagNamePicker placeholder={labelFor("tags",filters.tags,tagStatus)} selectedNames={filters.tags} statusChoices={statusChoices("tags")} onToggle={value=>apply({kind:"tag",value})} getTypedNameLabel={name=>`Filter by ${name}`}/></div>
      <div className="min-w-32"><ListNamePicker placeholder={labelFor("collections",filters.collections,collectionStatus)} selectedNames={filters.collections} statusChoices={statusChoices("collections")} onToggle={value=>apply({kind:"collection",value})}/></div>
      <MoreFilters filters={filters} apply={apply} onReset={resetMore}/>
      {active&&<Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={()=>apply({kind:"clear"})}>Clear filters</Button>}
    </section>
    </SearchHeaderRow>
    {hasChips&&<div className="flex flex-wrap items-center gap-2">
      {filters.tags.map(value=><Chip key={`tag:${value}`} onRemove={()=>apply({kind:"tag",value})}>{`#${value}`}</Chip>)}
      {filters.collections.map(value=><Chip key={`list:${value}`} onRemove={()=>apply({kind:"collection",value})}>{`Collection: ${value}`}</Chip>)}
      {groups.map((group:StatusGroup)=>{const value=statusValue(filters,group);return value==="any"?null:<Chip key={group} onRemove={()=>apply({kind:"status",group,value:"any",preserveNames:true})}>{STATUS_LABELS[group][value]}</Chip>;})}
      {(filters.date.age||filters.date.after||filters.date.before)&&<Chip onRemove={()=>apply({kind:"date",value:{}})}>{dateLabel(filters.date)}</Chip>}
      {filters.source&&<Chip onRemove={()=>apply({kind:"source",value:""})}>{`Source: ${SOURCE_LABELS[filters.source]??filters.source}`}</Chip>}
      {filters.url&&<Chip onRemove={()=>apply({kind:"url",value:""})}>{`URL: ${filters.url}`}</Chip>}
    </div>}
  </>;
}
