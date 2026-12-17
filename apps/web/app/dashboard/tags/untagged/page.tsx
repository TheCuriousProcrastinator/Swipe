import type { Metadata } from "next";
import Link from "next/link";
import Bookmarks from "@/components/dashboard/bookmarks/Bookmarks";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Untagged elements | Swipe" };

export default function UntaggedPage() {
  return <Bookmarks
    header={<PageHeader title="Untagged elements" meta={<Link href="/dashboard/tags" className="text-xs text-muted-foreground hover:text-foreground hover:underline">All tags</Link>} />}
    query={{ archived: false, untagged: true }}
  />;
}
