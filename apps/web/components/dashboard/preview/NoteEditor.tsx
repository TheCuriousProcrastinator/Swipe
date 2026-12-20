import { useEffect, useState } from "react";
import { Check, Pencil } from "lucide-react";
import SidebarSectionHeading from "@/components/shared/sidebar/SidebarSectionHeading";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useClientConfig } from "@/lib/clientConfig";
import { useTranslation } from "@/lib/i18n/client";
import type { ZBookmark } from "@karakeep/shared/types/bookmarks";
import { useNoteDraft } from "./useNoteDraft";
import { NoteText } from "./NoteText";

export function NoteEditor({ bookmark, disabled }: { bookmark: ZBookmark; disabled?: boolean }) {
  const { t } = useTranslation();
  const isReadOnly = !!useClientConfig().demoMode || disabled;
  const label = t("common.note");
  const { value, status, flush, onChange } = useNoteDraft(bookmark.id, bookmark.note ?? "");
  const [editing, setEditing] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const hasNote = value.trim().length > 0;
  const statusText = {
    idle: t("preview.saves_automatically"),
    saving: t("preview.saving"),
    saved: t("preview.saved"),
    failed: t("preview.save_failed"),
  }[status];

  useEffect(() => {
    setShowSaved(status === "saved");
    if (status !== "saved") return;
    const timer = window.setTimeout(() => setShowSaved(false), 2000);
    return () => window.clearTimeout(timer);
  }, [status, bookmark.id]);

  const changeEditing = (open: boolean) => {
    if (!open) flush();
    setEditing(open && !isReadOnly);
  };

  return (
    <section className={hasNote ? "flex min-w-0 flex-col gap-1.5" : "grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2"} aria-label={label}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <SidebarSectionHeading>{label}</SidebarSectionHeading>
        <div className="flex items-center gap-1">
          {!isReadOnly && status !== "idle" && (status !== "saved" || showSaved) && (
            <span role="status" title={statusText} className={status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {status === "saved" ? <><Check className="size-3.5" aria-hidden="true"/><span className="sr-only">{statusText}</span></> : statusText}
            </span>
          )}
          {!isReadOnly && hasNote && <Button type="button" variant="ghost" size="none" className="size-8 text-muted-foreground hover:text-foreground max-sm:size-11 [@media(pointer:coarse)]:size-11" title="Edit note" aria-label="Edit note" onClick={() => changeEditing(true)}><Pencil className="size-3.5"/></Button>}
        </div>
      </div>
      {hasNote ? <>
        <div key={bookmark.id} tabIndex={0} role="region" aria-label={label} className="max-h-[160px] min-w-0 overflow-y-auto overflow-x-hidden rounded-md bg-muted/50 p-3 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="prose prose-sm dark:prose-invert max-w-none break-words text-[13px] leading-relaxed prose-p:my-2 prose-headings:my-2 prose-blockquote:my-2 prose-blockquote:border-l-2 prose-blockquote:pl-3 prose-blockquote:not-italic prose-blockquote:font-normal prose-li:my-0.5 prose-pre:overflow-x-auto prose-hr:my-3 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            <NoteText value={value} linksActive={true}/>
          </div>
        </div>
      </> : !isReadOnly ? <Button type="button" variant="ghost" size="none" className="h-8 justify-start gap-2 px-0 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground" onClick={() => changeEditing(true)}><Pencil className="size-3.5"/>Add note</Button> : null}
      {!isReadOnly && <Dialog open={editing} onOpenChange={changeEditing}>
        <DialogContent size="lg" sheetOnPhone>
          <DialogHeader><DialogTitle>{label}</DialogTitle><DialogDescription>{t("preview.saves_automatically")}</DialogDescription></DialogHeader>
          <Textarea rows={12} className="min-h-[35dvh] max-h-[60dvh] w-full resize-y overflow-auto text-sm leading-relaxed" value={value} aria-label={label} placeholder={t("preview.note_placeholder")} onChange={e => onChange(e.currentTarget.value)} onBlur={flush}/>
          <DialogFooter><span role="status" className={status === "failed" ? "mr-auto self-center text-xs text-destructive" : "mr-auto self-center text-xs text-muted-foreground"}>{statusText}</span><Button type="button" onClick={() => changeEditing(false)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>}
    </section>
  );
}
