"use client";

import { CollectionIcon } from "@/components/dashboard/lists/CollectionIcon";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { ZBookmarkList } from "@karakeep/shared/types/lists";

import { EditListModal } from "../lists/EditListModal";

export default function BatchCollectionPicker({
  collections,
  value,
  disabled,
  onChange,
}: {
  collections: ZBookmarkList[];
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState<ZBookmarkList | null>(null);
  const pendingCreate = useRef(false);

  const options =
    created && !collections.some((list) => list.id === created.id)
      ? [...collections, created]
      : collections;

  const selected = options.find((list) => list.id === value);

  function select(id: string) {
    onChange(id);
    setOpen(false);
  }

  return (
    <>
      <Popover
        open={open && !disabled}
        onOpenChange={setOpen}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-label="Collection"
            aria-expanded={open && !disabled}
            disabled={disabled}
            className="w-full justify-between"
          >
            <span className="truncate">
              {selected
                ? <><CollectionIcon list={selected} /> {selected.name}</>
                : value
                  ? "Current collection"
                  : "No collection"}
            </span>
            <ChevronsUpDown className="size-4 opacity-50" />
          </Button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="w-[--radix-popover-trigger-width] p-0"
          onWheel={(event) => event.stopPropagation()}
          onCloseAutoFocus={(event) => {
            if (pendingCreate.current) {
              pendingCreate.current = false;
              event.preventDefault();
              setCreateOpen(true);
            }
          }}
        >
          <Command>
            <CommandInput placeholder="Search collections..." />
            <CommandList>
              <CommandEmpty>No matching collections</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="no-collection"
                  keywords={["No collection"]}
                  onSelect={() => select("")}
                >
                  <Check className={value ? "opacity-0" : "opacity-100"} />
                  No collection
                </CommandItem>

                {[...options]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((list) => (
                    <CommandItem
                      key={list.id}
                      value={list.id}
                      keywords={[list.name]}
                      onSelect={() => select(list.id)}
                    >
                      <Check
                        className={
                          value === list.id ? "opacity-100" : "opacity-0"
                        }
                      />
                      <span className="truncate">
                        <CollectionIcon list={list} /> {list.name}
                      </span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            </CommandList>
          </Command>

          <div className="border-t p-1">
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                pendingCreate.current = true;
                setOpen(false);
              }}
            >
              <Plus className="size-4" />
              New collection
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {createOpen && (
        <EditListModal
          open={createOpen}
          setOpen={setCreateOpen}
          prefill={{ type: "manual" }}
          manualOnly
          onCreated={(list) => {
            setCreated(list);
            onChange(list.id);
          }}
        />
      )}
    </>
  );
}
