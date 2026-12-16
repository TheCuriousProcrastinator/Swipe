import { MessageSquare } from "lucide-react";
import { BookmarkTypes, ZBookmark } from "@karakeep/shared/types/bookmarks";
import { tweetForUrl, tweetId } from "@karakeep/shared/swipe/tweet";
import { SwipeTweetContent } from "../../bookmarks/SwipeTweetContent";
import { ContentRenderer } from "./types";

function canRenderX(bookmark: ZBookmark): boolean {
  return bookmark.content.type === BookmarkTypes.LINK && tweetId(bookmark.content.url) !== null;
}

function XRendererComponent({ bookmark }: { bookmark: ZBookmark }) {
  if (bookmark.content.type !== BookmarkTypes.LINK) return null;
  const id = tweetId(bookmark.content.url);
  if (!id) return null;
  const tweet = tweetForUrl(bookmark.content.url, bookmark.content.tweetData);
  return (
    <div className="h-full w-full overflow-auto p-4 sm:p-8">
      <div className="mx-auto flex max-w-xl flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        {tweet ? <SwipeTweetContent tweet={tweet} mode="detail" /> : <div className="space-y-2"><p className="font-medium">Post details unavailable</p><p className="text-sm text-muted-foreground">Refresh the bookmark to retrieve the post. If it cannot be retrieved, the original link remains available.</p></div>}
        <a href={`https://x.com/i/status/${id}`} target="_blank" rel="noreferrer" className="w-fit text-sm text-muted-foreground hover:underline">View on X</a>
      </div>
    </div>
  );
}

export const xRenderer: ContentRenderer = {
  id: "x",
  name: "X (Twitter)",
  icon: MessageSquare,
  canRender: canRenderX,
  component: XRendererComponent,
  priority: 10,
};
