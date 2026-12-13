import type { Metadata } from "next";
import AllListsView from "@/components/dashboard/lists/AllListsView";
import { PendingInvitationsCard } from "@/components/dashboard/lists/PendingInvitationsCard";
import { useTranslation } from "@/lib/i18n/server";
import { api } from "@/server/api/client";

export async function generateMetadata(): Promise<Metadata> {
  // oxlint-disable-next-line rules-of-hooks
  const { t } = await useTranslation();
  return {
    title: `${t("swipe.collections", { defaultValue: "Collections" })} | Swipe`,
  };
}

export default async function ListsPage() {
  const [lists, stats] = await Promise.all([
    api.lists.list(),
    api.users.bookmarkCounts(),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <AllListsView
        pendingInvitations={<PendingInvitationsCard />}
        archivedCount={stats.numArchived}
        favoritesCount={stats.numFavorites}
        initialData={lists.lists}
      />
    </div>
  );
}
