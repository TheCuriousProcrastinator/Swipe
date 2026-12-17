"use client";

import { CollectionIconPath } from "@/components/dashboard/lists/CollectionIcon";
import { useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { selectTriggerClass } from "@/components/ui/select";
import { FilterSegments, filterPanelClass, filterTriggerClass, filterPickerPanelClass, filterPickerCommandClass, filterPickerListClass, type FilterChoice } from "@/components/dashboard/search/SearchFilterAppearance";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";

import { useBookmarkLists } from "@karakeep/shared-react/hooks/lists";

/**
 * Picks several of your lists by name, the way `list:` matches them. The popover
 * stays open between picks and picking a selected list removes it.
 */
export function ListNamePicker({
  id,
  placeholder,
  selectedNames,
  onToggle,
  excludeListId,
  statusChoices,
}: {
  id?: string;
  placeholder: string;
  selectedNames: string[];
  onToggle: (name: string) => void;
  excludeListId?: string;
  statusChoices?: FilterChoice[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data } = useBookmarkLists();

  // `list:` only looks at lists you own
  const paths = (data?.allPaths ?? []).filter((path) => {
    const list = path[path.length - 1];
    return list.userRole === "owner" && list.id !== excludeListId;
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(selectTriggerClass,statusChoices && filterTriggerClass)}
        >
          <span className="truncate text-muted-foreground/85">
            {placeholder}
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        // It sits in the right column, and opens wider than its trigger.
        align="end"
        collisionPadding={8}
        className={cn("w-[--radix-popover-trigger-width] min-w-72 p-0",statusChoices && cn(filterPanelClass,filterPickerPanelClass))}
        // The dialog around it would otherwise swallow the scrolling.
        onWheel={(e) => e.stopPropagation()}
      >
        <Command className={statusChoices ? filterPickerCommandClass : undefined}>
          <CommandInput
            placeholder={t("lists.builder.lists_search_placeholder")}
            className="h-9 max-sm:h-11"
          />
          {statusChoices && <div className="shrink-0 border-b border-border/70 p-2 dark:border-[#383838]">
            <FilterSegments label="Manual collection status" choices={statusChoices.map(choice => ({...choice,onSelect: () => { choice.onSelect(); setOpen(false); }}))}/>
          </div>}
          <CommandList className={cn("max-h-60",statusChoices && filterPickerListClass)}>
            <CommandEmpty>{t("lists.builder.lists_none_found")}</CommandEmpty>
            <CommandGroup heading={statusChoices ? "Match all selected collections" : undefined}>
              {paths.map((path) => {
                const list = path[path.length - 1];
                return (
                  <CommandItem
                    key={list.id}
                    value={list.id}
                    keywords={[list.name]}
                    onSelect={() => onToggle(list.name)}
                    className="cursor-pointer max-sm:min-h-11"
                  >
                    {statusChoices ? (<span className={cn("flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-muted-foreground/60", selectedNames.includes(list.name) && "border-foreground bg-foreground text-background")}>
                    <Check className={cn("!size-3", selectedNames.includes(list.name) ? "opacity-100" : "opacity-0")} />
                  </span>) : (
                    <Check
                      className={cn(
                        "size-4",
                        selectedNames.includes(list.name)
                          ? "opacity-100"
                          : "opacity-0",
                      )}
                    />
                    )}
                    <span className="truncate"><CollectionIconPath path={path} /></span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
