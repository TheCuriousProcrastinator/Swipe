"use client";

import { useRouter } from "next/navigation";
import GlobalActions from "../GlobalActions";
import ContextualHeader from "../header/ContextualHeader";
import { TagOptions } from "@/components/dashboard/tags/TagOptions";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/client";
import { useQuery } from "@tanstack/react-query";
import { Bot, Hash, MoreHorizontal, User } from "lucide-react";

import { useTRPC } from "@karakeep/shared-react/trpc";
import { ZGetTagResponse } from "@karakeep/shared/types/tags";

export default function TagHeader({
  initialData,
}: {
  initialData: ZGetTagResponse;
}) {
  const api = useTRPC();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: tag, error } = useQuery(
    api.tags.get.queryOptions({ tagId: initialData.id }, { initialData }),
  );

  if (error?.data?.code === "NOT_FOUND") {
    router.push("/dashboard/tags");
  }

  const aiCount = tag.numBookmarksByAttachedType.ai ?? 0;
  const humanCount = tag.numBookmarksByAttachedType.human ?? 0;

  return (
    <>
    <ContextualHeader>
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Hash className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold leading-tight tracking-tight">
            {tag.name}
          </h1>
        </div>
      </div>
      <div className="ml-auto flex min-h-10 shrink-0 items-center gap-0.5">
        <GlobalActions />
        <TagOptions tag={tag}>
          <Button variant="ghost" size="none" className="size-9 max-sm:size-11" aria-label="Tag options">
            <MoreHorizontal className="size-[18px]" />
          </Button>
        </TagOptions>
      </div>
    </div>
    </ContextualHeader>
    <div className="-mt-2 min-w-0 pl-[52px]">
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{t("swipe.elements_count", { count: tag.numBookmarks, defaultValue: tag.numBookmarks === 1 ? "{{count}} element" : "{{count}} elements" })}</span>
            {humanCount > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="flex items-center gap-1">
                  <User className="size-3.5" />
                  {t("tags.attached_by_you", { count: humanCount })}
                </span>
              </>
            )}
            {aiCount > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="flex items-center gap-1">
                  <Bot className="size-3.5" />
                  {t("tags.attached_by_ai", { count: aiCount })}
                </span>
              </>
            )}
          </div>
    </div>
    </>
  );
}
