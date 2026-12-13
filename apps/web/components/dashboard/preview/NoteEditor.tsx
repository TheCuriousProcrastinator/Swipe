import { useEffect, useRef, useState } from "react";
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
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const hasNote = value.trim().length > 0;
  const statusText = {
    idle: t("preview.saves_automatically"),
    saving: t("preview.saving"),
    saved: t("preview.saved"),
    failed: t("preview.save_failed"),
  }[status];

  useEffect(() => {
    const outer = viewport.current;
    const inner = body.current;
    if (!outer || !inner) { setOverflows(false); return; }
    const measure = () => {
      if (outer.clientWidth === 0) return;
      if (!expanded) setOverflows(inner.scrollHeight > outer.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [value, expanded, hasNote]);

  const changeEditing = (open: boolean) => {
    if (!open) flush();
    setEditing(open && !isReadOnly);
  };

  return (
    <section className="flex min-w-0 flex-col gap-1.5" aria-label={label}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <SidebarSectionHeading>{label}</SidebarSectionHeading>
        <div className="flex items-center gap-1">
          {!isReadOnly && status !== "idle" && (
            <span role="status" title={statusText} className={status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {status === "saved" ? <><Check className="size-3.5" aria-hidden="true"/><span className="sr-only">{statusText}</span></> : statusText}
            </span>
          )}
          {!isReadOnly && hasNote && <Button type="button" variant="ghost" size="none" className="size-8 text-muted-foreground hover:text-foreground max-sm:size-11 [@media(pointer:coarse)]:size-11" title="Edit note" aria-label="Edit note" onClick={() => changeEditing(true)}><Pencil className="size-3.5"/></Button>}
        </div>
      </div>
      {hasNote ? <>
        <div ref={viewport} className={expanded ? "min-w-0" : "max-h-[9rem] min-w-0 overflow-hidden"}>
          <div ref={body} className="prose prose-sm dark:prose-invert max-w-none break-words text-sm leading-relaxed prose-p:my-2 prose-headings:my-2 prose-blockquote:my-2 prose-blockquote:border-l-2 prose-blockquote:pl-3 prose-blockquote:not-italic prose-blockquote:font-normal prose-li:my-0.5 prose-pre:overflow-x-auto prose-hr:my-3 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            <NoteText value={value} linksActive={expanded || !overflows}/>
          </div>
        </div>
        {(overflows || expanded) && <Button type="button" variant="ghost" size="none" className="h-7 w-fit px-0 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Show less" : "Read more"}</Button>}
      </> : !isReadOnly ? <Button type="button" variant="ghost" size="none" className="h-8 justify-start gap-2 px-0 text-sm font-normal text-muted-foreground hover:bg-transparent hover:text-foreground" onClick={() => changeEditing(true)}><Pencil className="size-3.5"/>Add note</Button> : null}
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
