import { redirect } from "next/navigation";
import ContextualHeader from "@/components/dashboard/header/ContextualHeader";
import GlobalActions from "@/components/dashboard/GlobalActions";
import { Separator } from "@/components/ui/separator";
import { getUserLocalSettings } from "@/lib/userLocalSettings/userLocalSettings";
import { api } from "@/server/api/client";
import { getServerAuthSession } from "@/server/auth";

import type { ZGetBookmarksRequest } from "@karakeep/shared/types/bookmarks";

import UpdatableBookmarksGrid from "./UpdatableBookmarksGrid";

export default async function Bookmarks({
  query,
  header,
  showDivider,
  headerIncludesActions = false,
  showEditorCard = false,
}: {
  query: Omit<ZGetBookmarksRequest, "sortOrder" | "includeContent">; // Sort order comes from user local settings
  header?: React.ReactNode;
  headerIncludesActions?: boolean;
  showDivider?: boolean;
  showEditorCard?: boolean;
}) {
  const session = await getServerAuthSession();
  if (!session) {
    redirect("/");
  }

  const { sortOrder } = await getUserLocalSettings();
  const bookmarks = await api.bookmarks.getBookmarks({
    ...query,
    sortOrder,
  });

  return (
    <div className="flex flex-col gap-4">
      {headerIncludesActions ? header : (
        <ContextualHeader>
          <div className="flex min-h-10 flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {header && <div className="min-w-0 flex-1 basis-48">{header}</div>}
            <GlobalActions />
          </div>
        </ContextualHeader>
      )}
      {showDivider && <Separator />}
      <UpdatableBookmarksGrid
        query={query}
        bookmarks={bookmarks}
        showEditorCard={showEditorCard}
      />
    </div>
  );
}
