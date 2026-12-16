import { getServerAuthSession } from "@/server/auth";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@karakeep/db";
import { assets, bookmarkLinks, bookmarks, swipeSocialArchives, swipeSocialCharges } from "@karakeep/db/schema";
import { getSocialConfig } from "@karakeep/shared-server";
import { canReserveSocial, instagramPostUrl, SOCIAL_MONTH_CAP_MICROS, utcMonth, type SocialArchiveView } from "@karakeep/shared/swipe/socialArchive";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = {"Cache-Control":"private, no-store"};
export async function GET(_request:Request,{params}:{params:Promise<{bookmarkId:string}>}) {
  const session=await getServerAuthSession();
  if(!session?.user?.id) return new Response(null,{status:401,headers});
  const {bookmarkId}=await params;
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(bookmarkId))return new Response(null,{status:404,headers});
  const link=db.select({url:bookmarkLinks.url,createdAt:bookmarks.dbCreatedAt,archived:bookmarks.archived,source:bookmarks.source}).from(bookmarks).innerJoin(bookmarkLinks,eq(bookmarks.id,bookmarkLinks.id)).where(and(eq(bookmarks.id,bookmarkId),eq(bookmarks.userId,session.user.id))).get();
  const canonical=link&&instagramPostUrl(link.url);
  if(!link||!canonical)return new Response(null,{status:404,headers});
  const config=getSocialConfig();
  const enabled=config?.owner===session.user.id;
  const usage=enabled?db.select({total:sql<number>`coalesce(sum(coalesce(${swipeSocialCharges.settledMicros}, ${swipeSocialCharges.reservedMicros})),0)`}).from(swipeSocialCharges).where(eq(swipeSocialCharges.month,utcMonth())).get()?.total??0:undefined;
  const row=db.select().from(swipeSocialArchives).where(eq(swipeSocialArchives.bookmarkId,bookmarkId)).get();
  let result:SocialArchiveView={status:!enabled?"disabled":link.archived||link.createdAt.getTime()<config!.enabledAfter*1000?"not-queued":link.source!=="web"?"not-web-capture":!canReserveSocial(usage??0)?"budget-limit":"pending",media:[]};
  if(row&&row.url===canonical) {
    const media=row.media??[];
    const found=media.length?db.select({id:assets.id,contentType:assets.contentType}).from(assets).where(and(eq(assets.bookmarkId,bookmarkId),eq(assets.userId,session.user.id),inArray(assets.id,media.map(m=>m.assetId)))).all():[];
    const present=media.filter(m=>found.some(f=>f.id===m.assetId&&f.contentType===m.mime));
    result={status:row.status==="archived"&&(!present.length||present.length!==media.length)?"partial":row.status,media:present,creator:row.creator,caption:row.caption,publishedAt:row.publishedAt};
  }
  if(usage!==undefined){
    const actual=db.select({total:sql<number>`coalesce(sum(${swipeSocialCharges.settledMicros}),0)`}).from(swipeSocialCharges).where(eq(swipeSocialCharges.month,utcMonth())).get()?.total??0;
    result.usedMicros=usage;result.actualMicros=actual;result.heldMicros=Math.max(0,usage-actual);result.capMicros=SOCIAL_MONTH_CAP_MICROS;
    result.canQueue=!link.archived&&!row&&canReserveSocial(usage);
    if(result.status==="pending"&&!canReserveSocial(usage))result.status="budget-limit";
  }
  return Response.json(result,{headers});
}
