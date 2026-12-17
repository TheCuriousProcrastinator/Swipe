"use client";

import { CollectionIcon, type CollectionIconData } from "@/components/dashboard/lists/CollectionIcon";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSession } from "@/lib/auth/client";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, MoreHorizontal } from "lucide-react";

import { useTRPC } from "@karakeep/shared-react/trpc";
import type { ZBookmarkList } from "@karakeep/shared/types/lists";

import {
  getCoverCandidate,
  selectCover,
  type CoverCandidate,
} from "./collectionCover";
import { ListItemCount, ListPrivacyLabel } from "./ListHeaderComponents";
import { ListOptions } from "./ListOptions";

function CoverImage({
  cover,
  list,
}: {
  cover: CoverCandidate | null;
  list: CollectionIconData;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted">
      {cover && !failed ? (
        <Image
          src={cover.url}
          alt=""
          fill
          unoptimized
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-5xl">
          <CollectionIcon list={list} />
        </div>
      )}
    </div>
  );
}

function CollectionTile({
  list,
  parentName,
}: {
  list: ZBookmarkList;
  parentName?: string;
}) {
  const api = useTRPC();
  const { data: session } = useSession();

  const storageKey = session?.user?.id
    ? `swipe:collection-cover:${session.user.id}:${list.id}`
    : null;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    try {
      setSelectedId(storageKey ? localStorage.getItem(storageKey) : null);
    } catch {
      setSelectedId(null);
    }
  }, [storageKey]);

  const { data } = useQuery(
    api.bookmarks.getBookmarks.queryOptions(
      {
        listId: list.id,
        limit: 24,
        sortOrder: "desc",
        includeContent: false,
      },
      {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
      },
    ),
  );

  const candidates = (data?.bookmarks ?? [])
    .map(getCoverCandidate)
    .filter((item): item is CoverCandidate => item !== null);

  const cover = selectCover(candidates, selectedId);

  function choose(id: string | null) {
    setSelectedId(id);

    try {
      if (storageKey) {
        if (id) localStorage.setItem(storageKey, id);
        else localStorage.removeItem(storageKey);
      }
    } catch {
      // The cover remains selected for this session.
    }

    setPickerOpen(false);
  }

  return (
    <article className="group relative min-w-0">
      <Link
        href={`/dashboard/lists/${list.id}`}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CoverImage
          key={cover?.url ?? "empty"}
          cover={cover}
          list={list}
        />
        <div className="px-1 pb-2 pt-3">
          <h3 className="truncate font-medium">{list.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <ListItemCount list={list} />
            {list.type === "smart" && <span>Smart</span>}
            {parentName && <span>{parentName}</span>}
            {(list.public || list.hasCollaborators) && (
              <ListPrivacyLabel list={list} />
            )}
          </div>
        </div>
      </Link>

      <div className="absolute right-2 top-2 flex gap-1 rounded-lg bg-background/90 p-1 shadow-sm backdrop-blur-sm transition-opacity [@media(pointer:fine)]:sm:opacity-0 [@media(pointer:fine)]:sm:group-hover:opacity-100 [@media(pointer:fine)]:sm:group-focus-within:opacity-100">
        {candidates.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Choose cover for ${list.name}`}
            title="Choose cover"
            onClick={() => setPickerOpen(true)}
          >
            <ImagePlus className="size-4" />
          </Button>
        )}
        <ListOptions list={list}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Options for ${list.name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </ListOptions>
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent
          className="max-w-xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle>Collection cover</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Choose from recent elements in this collection.
            Your selection is saved in this browser.
          </p>
          <Button
            variant="outline"
            type="button"
            onClick={() => choose(null)}
          >
            Automatic cover
          </Button>
          <div className="grid max-h-[55dvh] grid-cols-3 gap-3 overflow-y-auto">
            {candidates.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                aria-pressed={selectedId === item.id}
                onClick={() => choose(item.id)}
                className="rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
              >
                <CoverImage cover={item} list={list} />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}

export default function CollectionGallery({
  lists,
}: {
  lists: ZBookmarkList[];
}) {
  const owned = lists.filter((list) => list.userRole === "owner");
  const shared = lists.filter((list) => list.userRole !== "owner");

  return (
    <div className="space-y-8">
      {[
        { title: "Your collections", items: owned },
        { title: "Shared collections", items: shared },
      ].map(({ title, items }) =>
        items.length ? (
          <section key={title} className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground">
              {title}
            </h2>
            <div className="grid grid-cols-2 gap-x-5 gap-y-6 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {[...items]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((list) => (
                  <CollectionTile
                    key={list.id}
                    list={list}
                    parentName={
                      lists.find((parent) => parent.id === list.parentId)?.name
                    }
                  />
                ))}
            </div>
          </section>
        ) : null,
      )}
    </div>
  );
}
