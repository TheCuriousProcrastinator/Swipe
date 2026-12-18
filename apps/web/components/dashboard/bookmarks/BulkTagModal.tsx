"use client";

import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import QuickTagPicker from "./QuickTagPicker";
import { useFocusTagInputOnOpen } from "./TagModal";

export default function BulkTagModal({ bookmarkIds, open, setOpen }: {
  bookmarkIds: string[]; open: boolean; setOpen: (open: boolean) => void;
}) {
  const [ids] = useState(()=>[...new Set(bookmarkIds)]);
  const busy = useRef(false);
  const [saving,setSaving] = useState(false);
  const focus = useFocusTagInputOnOpen();
  return (
    <Dialog open={open} onOpenChange={next=>{if(!busy.current)setOpen(next);}}>
      <DialogContent className="sm:max-w-sm" hideCloseBtn={saving} {...focus}>
        <DialogHeader>
          <DialogTitle>{ids.length===1 ? "Tags" : `Tags for ${ids.length} elements`}</DialogTitle>
          <DialogDescription>Changes apply to the selected elements.</DialogDescription>
        </DialogHeader>
        {open && <QuickTagPicker bookmarkIds={ids} onBusyChange={next=>{busy.current=next;setSaving(next);}}/>}
      </DialogContent>
    </Dialog>
  );
}
