"use client";

import { CollectionIcon } from "@/components/dashboard/lists/CollectionIcon";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MoreHorizontal, Sparkles } from "lucide-react";

import { useTRPC } from "@karakeep/shared-react/trpc";
import { parseSearchQuery } from "@karakeep/shared/searchQueryParser";
import { ZBookmarkList } from "@karakeep/shared/types/lists";

import GlobalActions from "../GlobalActions";
import ContextualHeader from "../header/ContextualHeader";
import QueryExplainerTooltip from "../search/QueryExplainerTooltip";
import { ListOptions } from "./ListOptions";
import {
  ListCollaboratorsIcons,
  ListPrivacyLabel,
} from "./ListHeaderComponents";

export default function ListHeader({
  initialData,
}: {
  initialData: ZBookmarkList;
}) {
  const api = useTRPC();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: list, error } = useQuery(
    api.lists.get.queryOptions(
      {
        listId: initialData.id,
      },
      {
        initialData,
      },
    ),
  );

  const { data: statsData } = useQuery(
    api.lists.stats.queryOptions(undefined, {
      placeholderData: keepPreviousData,
    }),
  );
  const itemCount = statsData?.stats.get(list.id);

  const parsedQuery = useMemo(() => {
    if (!list.query) {
      return null;
    }
    return parseSearchQuery(list.query);
  }, [list.query]);

  if (error) {
    // This is usually exercised during list deletions.
    if (error.data?.code == "NOT_FOUND") {
      router.push("/dashboard/lists");
    }
  }

  return (
    <>
    <ContextualHeader>
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-3xl">
          <CollectionIcon list={list} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-2xl font-semibold leading-tight tracking-tight">
            {list.name}
          </h1>
        </div>
      </div>
      <div className="ml-auto flex min-h-10 shrink-0 items-center gap-0.5">
        <GlobalActions />
        <ListOptions list={list}>
          <Button variant="ghost" size="none" className="size-9 max-sm:size-11" aria-label="Collection options">
            <MoreHorizontal className="size-[18px]" />
          </Button>
        </ListOptions>
      </div>
    </div>
    </ContextualHeader>
    <div className="-mt-2 min-w-0 pl-[52px]">
          {list.description && (
            <p className="mt-1 text-muted-foreground">{list.description}</p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {itemCount !== undefined && (
              <>
                <span>{t("swipe.elements_count", { count: itemCount, defaultValue: itemCount === 1 ? "{{count}} element" : "{{count}} elements" })}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <ListPrivacyLabel list={list} />
            {parsedQuery && (
              <>
                <span aria-hidden>·</span>
                <QueryExplainerTooltip
                  parsedSearchQuery={parsedQuery}
                  trigger={
                    <button
                      type="button"
                      className="inline-flex cursor-help items-center gap-1 transition-colors hover:text-foreground"
                    >
                      <Sparkles className="size-3.5" />
                      {t("swipe.smart_collection", { defaultValue: "Smart collection" })}
                    </button>
                  }
                />
              </>
            )}
            <ListCollaboratorsIcons list={list} />
          </div>
    </div>
    </>
  );
}
