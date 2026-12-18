import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { useTranslation } from "@/lib/i18n/client";

import type { ZBookmark } from "@karakeep/shared/types/bookmarks";

import QuickTagPicker from "./QuickTagPicker";

/**
 * Straight to adding a tag, rather than to the first chip's remove button. A touch
 * screen's keyboard can wait, as it may be about removing one.
 */
export function useFocusTagInputOnOpen() {
  const contentRef = useRef<HTMLDivElement>(null);
  const isTouch = useMediaQuery("(pointer: coarse)");
  return {
    ref: contentRef,
    onOpenAutoFocus: (e: Event) => {
      e.preventDefault();
      if (!isTouch) {
        contentRef.current?.querySelector("input")?.focus();
      }
    },
  };
}

export default function TagModal({
  bookmark: initialData,
  open,
  setOpen,
}: {
  bookmark: ZBookmark;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const focusTagInput = useFocusTagInputOnOpen();
  const busy = useRef(false);
  const [saving,setSaving] = useState(false);
  return (
    <Dialog open={open} onOpenChange={next=>{if(!busy.current)setOpen(next);}}>
      <DialogContent className="sm:max-w-sm" hideCloseBtn={saving} {...focusTagInput}>
        <DialogHeader>
          <DialogTitle>{t("actions.edit_tags")}</DialogTitle>
        </DialogHeader>
        {open && <QuickTagPicker bookmarkIds={[initialData.id]} onBusyChange={next=>{busy.current=next;setSaving(next);}}/>}
      </DialogContent>
    </Dialog>
  );
}

export function useTagModal(bookmark: ZBookmark) {
  const [open, setOpen] = useState(false);

  return {
    open,
    setOpen,
    content: open && (
      <TagModal bookmark={bookmark} open={open} setOpen={setOpen} />
    ),
  };
}
