"use client";
import { useSession } from "@/lib/auth/client";
import { useSocialArchive } from "@/lib/socialArchive";
import { HardDrive, Clock, AlertCircle } from "lucide-react";
import { instagramPostUrl } from "@karakeep/shared/swipe/socialArchive";
import type { ZBookmarkTypeLink } from "@karakeep/shared/types/bookmarks";
export default function SocialArchiveIndicator({bookmark}:{bookmark:ZBookmarkTypeLink}){
 const {data:session}=useSession();
 const enabled=!!instagramPostUrl(bookmark.content.url)&&session?.user?.id===bookmark.userId;
 const {data}=useSocialArchive(bookmark.id,enabled);
 if(!enabled||!data)return null;
 const status=data.status;
 if(status==="archived"&&data.media.length)return <span role="img" aria-label="Media stored locally" title="Media stored locally" className="shrink-0 text-emerald-600 dark:text-emerald-400"><HardDrive className="size-3.5"/></span>;
 if(status==="pending"||status==="running")return <span role="img" aria-label="Media archive queued or processing" title="Media archive queued or processing" className="shrink-0 text-muted-foreground"><Clock className="size-3.5"/></span>;
 if(["partial","unavailable","uncertain","budget-limit"].includes(status))return <span role="img" aria-label="Media archive needs attention" title="Media archive needs attention" className="shrink-0 text-amber-600 dark:text-amber-400"><AlertCircle className="size-3.5"/></span>;
 return null;
}
