import { getServerAuthSession } from "@/server/auth";
import { getPublicIcon } from "@/server/publicWebsiteIcon";
import { db } from "@karakeep/db";
import { bookmarks, bookmarkLinks } from "@karakeep/db/schema";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return missing();
  const session = await getServerAuthSession();
  if (!session?.user?.id) return missing();
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return missing();
  const [link] = await db.select({ url: bookmarkLinks.url, crawlStatus: bookmarkLinks.crawlStatus })
    .from(bookmarkLinks).innerJoin(bookmarks, eq(bookmarkLinks.id, bookmarks.id))
    .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, session.user.id))).limit(1);
  if (!link || link.crawlStatus === "pending") return missing();
  const png = await getPublicIcon(link.url);
  if (!png) return missing();
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" } });
}
