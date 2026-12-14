"use client";

import { cn } from "@/lib/utils";

export const filterPanelClass = "rounded-xl border-border bg-popover shadow-xl dark:border-[#383838] dark:bg-[#202020]";
export const filterTriggerClass = "h-9 rounded-lg border-border bg-background text-foreground shadow-none dark:border-[#303030] dark:bg-[#1c1c1c] dark:hover:bg-[#292929] max-sm:h-11";
export const filterFieldClass = "h-8 min-w-0 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring dark:border-[#393939] dark:bg-[#292929] dark:hover:bg-[#303030] max-sm:h-10";
export const filterPickerPanelClass = "flex max-h-[var(--radix-popover-content-available-height)] flex-col overflow-hidden p-0";
export const filterPickerCommandClass = "min-h-0 bg-transparent [&_[cmdk-input-wrapper]]:shrink-0";
export const filterPickerListClass = "sidebar-scrollbar min-h-0 max-h-80 flex-1";

export type FilterChoice = {
  label: string;
  shortLabel?: string;
  selected: boolean;
  onSelect: () => void;
};

export function FilterSegments({ label, choices, className }: {
  label: string;
  choices: FilterChoice[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("grid min-w-0 grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5 dark:bg-[#292929]", className)}>
      {choices.map(choice => (
        <button key={choice.label} type="button" aria-label={choice.label} aria-pressed={choice.selected}
          className={cn("min-h-7 min-w-0 rounded-md border border-transparent px-1.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring max-sm:min-h-9",
            choice.selected ? "border-border bg-background text-foreground shadow-sm dark:border-[#606060] dark:bg-[#505050] dark:text-white" : "text-muted-foreground hover:bg-background/70 hover:text-foreground dark:hover:bg-[#393939]")}
          onClick={choice.onSelect}
          onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation(); }}
        >{choice.shortLabel ?? choice.label}</button>
      ))}
    </div>
  );
}
