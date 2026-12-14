import type { Metadata } from "next";
import React from "react";
import Bookmarks from "@/components/dashboard/bookmarks/Bookmarks";
import { PageHeader } from "@/components/ui/page-header";
import { useTranslation } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  // oxlint-disable-next-line rules-of-hooks
  const { t } = await useTranslation();
  return {
    title: `${t("swipe.all_elements", { defaultValue: "All elements" })} | Swipe`,
  };
}

export default async function BookmarksPage() {
  return (
    <div>
      <Bookmarks header={<PageHeader title="All elements" />} query={{ archived: false }} showEditorCard={true} />
    </div>
  );
}
