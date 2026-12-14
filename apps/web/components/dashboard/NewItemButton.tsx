"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import EditorCard from "@/components/dashboard/bookmarks/EditorCard";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipPortal,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "@/lib/i18n/client";
import { useKeyboardNavigationStore } from "@/lib/store/useKeyboardNavigationStore";
import { useNewItemTargetStore } from "@/lib/store/useNewItemTargetStore";
import { getOS } from "@/lib/utils";
import { Plus } from "lucide-react";

import { BookmarkGridContextProvider } from "@karakeep/shared-react/hooks/bookmark-grid-context";
import type { ZGetBookmarksRequest } from "@karakeep/shared/types/bookmarks";

import { resolveNewItemTarget } from "./resolveNewItemTarget";

// Capture is a global action, independent of the current grid or layout.
export default function NewItemButton() {
  const pathname = usePathname();
  const query = useNewItemTargetStore((state) => state.query);

  return <NewItemDialog query={resolveNewItemTarget(pathname, query)} />;
}

function NewItemDialog({ query }: { query: ZGetBookmarksRequest }) {
  const { t } = useTranslation();
  const open = useKeyboardNavigationStore((state) => state.newItemDialogOpen);
  const setOpen = useKeyboardNavigationStore(
    (state) => state.setNewItemDialogOpen,
  );

  // Keep the destination selected at open time, even if the grid changes.
  const [captureQuery, setCaptureQuery] = useState<ZGetBookmarksRequest | null>(null);
  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && !open) setCaptureQuery(query);
    if (!nextOpen) setCaptureQuery(null);
    setOpen(nextOpen);
  }

  useEffect(() => () => setOpen(false), [setOpen]);

  const label = `${t("swipe.new_element", { defaultValue: "New element" })} (${getOS() === "macos" ? "⌘" : "Ctrl"} + E)`;

  return (
    <>
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="none"
            className="h-10 w-10 shrink-0 gap-2 rounded-lg border-0 bg-foreground p-0 text-background hover:bg-foreground/85 hover:text-background dark:bg-foreground dark:hover:bg-foreground/85 md:w-auto md:px-3"
            aria-label={t("swipe.new_element", { defaultValue: "New element" })}
            onClick={() => handleOpenChange(true)}
          >
            <Plus className="size-[18px]" size={18} />
            <span className="hidden md:inline">{t("actions.add", { defaultValue: "Add" })}</span>
          </Button>
        </TooltipTrigger>
        <TooltipPortal>
          <TooltipContent>{label}</TooltipContent>
        </TooltipPortal>
      </Tooltip>
      <BookmarkGridContextProvider query={captureQuery ?? query}>
        <EditorCard dialog={{ open, onOpenChange: handleOpenChange }} />
      </BookmarkGridContextProvider>
    </>
  );
}
