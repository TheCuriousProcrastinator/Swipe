import Link from "next/link";
import { redirect } from "next/navigation";
import NewItemButton from "@/components/dashboard/NewItemButton";
import { DesktopSidebarHeader } from "@/components/shared/sidebar/CollapsibleDesktopSidebar";
import ProfileOptions from "@/components/dashboard/header/ProfileOptions";
import { SearchInput } from "@/components/dashboard/search/SearchInput";
import { getServerAuthSession } from "@/server/auth";

export default async function Header() {
  const session = await getServerAuthSession();
  if (!session) {
    redirect("/");
  }

  return (
    <header className="sticky left-0 right-0 top-0 z-50 flex h-16 w-full items-center gap-2 border-b border-border/40 bg-background px-3 sm:gap-3 sm:px-4 lg:grid lg:grid-cols-[minmax(13rem,1fr)_minmax(0,600px)_minmax(13rem,1fr)]">
      <DesktopSidebarHeader>
        <Link href={"/dashboard/bookmarks"} className="shrink-0">
          <span className="text-3xl font-semibold tracking-[-0.08em]">swipe.</span>
        </Link>
      </DesktopSidebarHeader>
      <div className="flex min-w-0 flex-1">
        <SearchInput className="min-w-0 rounded-lg bg-muted" />
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2">
        <NewItemButton />
        <ProfileOptions />
      </div>
    </header>
  );
}
