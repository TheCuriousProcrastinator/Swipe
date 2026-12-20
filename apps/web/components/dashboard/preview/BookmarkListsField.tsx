import { CollectionIconPath } from "@/components/dashboard/lists/CollectionIcon";
import { CollectionMembershipPill, canEditCollectionMembership } from "./CollectionMembershipPill";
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
import { toast } from "sonner";
import { useClientConfig } from "@/lib/clientConfig";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";

import type { ZBookmarkList } from "@karakeep/shared/types/lists";
import {
  useAddBookmarkToList,
  useBookmarkLists,
  useRemoveBookmarkFromList,
} from "@karakeep/shared-react/hooks/lists";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { listNameFromPath } from "@karakeep/shared/utils/listUtils";

/** Matches on list names only, as an item's value is its id. */
function filterByName(_value: string, search: string, keywords?: string[]) {
  const name = keywords?.join(" ").toLowerCase() ?? "";
  return name.includes(search.trim().toLowerCase()) ? 1 : 0;
}

export function BookmarkListsField({ bookmarkId }: { bookmarkId: string }) {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const demoMode = !!useClientConfig().demoMode;
  const [open, setOpen] = useState(false);

  const membershipKey = api.lists.getListsOfBookmark.queryKey({ bookmarkId });
  const { data } = useQuery(
    api.lists.getListsOfBookmark.queryOptions({ bookmarkId }),
  );
  const { data: allLists } = useBookmarkLists(undefined, { enabled: open });

  const onError = (e: { data?: { code?: string } | null; message: string }) => {
    // Takes back the optimistic change.
    queryClient.invalidateQueries({ queryKey: membershipKey });
    toast.error(e.data?.code === "BAD_REQUEST" ? e.message : t("common.something_went_wrong"));
  };
  // Serialize changes to the same collection and prevent stale Undo actions.
  const pendingListIds = useRef(new Set<string>());
  const operationVersions = useRef(new Map<string, object>());
  const { mutateAsync: addToList } = useAddBookmarkToList({ onError });
  const { mutateAsync: removeFromList } = useRemoveBookmarkFromList({ onError });

  const memberIds = new Set(data?.lists.map((list) => list.id));

  // Only manual lists take bookmarks by hand, and viewers can't change them.
  const editablePaths = allLists?.allPaths.filter((path) => {
    const list = path[path.length - 1];
    return canEditCollectionMembership(list, demoMode);
  });

  const changeMembership = async (list: ZBookmarkList, shouldBelong: boolean, offerUndo = true) => {
    if (!canEditCollectionMembership(list, demoMode) || pendingListIds.current.has(list.id)) return;
    const current = queryClient.getQueryData(membershipKey);
    if (!current || current.lists.some(l => l.id === list.id) === shouldBelong) return;
    pendingListIds.current.add(list.id);
    const version = {};
    operationVersions.current.set(list.id, version);
    try {
      await queryClient.cancelQueries({ queryKey: membershipKey });
      queryClient.setQueryData(membershipKey, old => old ? {
        ...old,
        lists: shouldBelong ? [...old.lists.filter(l => l.id !== list.id), list] : old.lists.filter(l => l.id !== list.id),
      } : old);
      await (shouldBelong ? addToList : removeFromList)({ bookmarkId, listId: list.id });
      if (!shouldBelong && offerUndo) {
        toast.success(`Removed from ${list.name}`, {
          action: { label: t("actions.undo"), onClick: () => {
            if (operationVersions.current.get(list.id) === version) void changeMembership(list, true, false);
          } },
        });
      } else if (!offerUndo) {
        toast.success(`Restored to ${list.name}`);
      }
    } catch {
      // The mutation's onError reports the failure and refetches membership.
      void queryClient.invalidateQueries({ queryKey: membershipKey });
    } finally {
      pendingListIds.current.delete(list.id);
    }
  };

  const toggle = (list: ZBookmarkList) => {
    const current = queryClient.getQueryData(membershipKey);
    if (current) void changeMembership(list, !current.lists.some(l => l.id === list.id));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 max-sm:gap-y-3 [@media(pointer:coarse)]:gap-y-3">
      {data?.lists.map(list => (
        <CollectionMembershipPill key={list.id} list={list} demoMode={demoMode}
          onRemove={() => void changeMembership(list, false)} />
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="none"
            disabled={demoMode}
            aria-label={t("swipe.add_to_collection", { defaultValue: "Add to collection" })}
            title={t("swipe.add_to_collection", { defaultValue: "Add to collection" })}
            className="relative h-8 gap-1 rounded-full px-2 text-sm font-normal text-muted-foreground hover:text-foreground max-sm:after:absolute max-sm:after:-inset-y-1.5 max-sm:after:inset-x-0 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-1.5 [@media(pointer:coarse)]:after:inset-x-0"
          >
            <Plus className="size-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={8}
          className="w-72 p-0"
          onWheel={(e) => e.stopPropagation()}
        >
          <Command filter={filterByName}>
            <CommandInput placeholder={t("swipe.search_collections", { defaultValue: "Search collections..." })} />
            <CommandList className="max-h-64">
              <CommandEmpty>{t("swipe.no_collections_found", { defaultValue: "No collections found" })}</CommandEmpty>
              <CommandGroup>
                {editablePaths?.map((path) => {
                  const list = path[path.length - 1];
                  const name = listNameFromPath(path);
                  const isMember = memberIds.has(list.id);
                  return (
                    <CommandItem
                      key={list.id}
                      value={list.id}
                      keywords={[name]}
                      aria-checked={isMember}
                      className="cursor-pointer max-sm:min-h-11 [@media(pointer:coarse)]:min-h-11"
                      onSelect={() => toggle(list)}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input",
                          isMember && "border-primary bg-primary",
                        )}
                      >
                        {isMember && (
                          <Check className="!size-3 text-primary-foreground" />
                        )}
                      </span>
                      <CollectionIconPath path={path} />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
