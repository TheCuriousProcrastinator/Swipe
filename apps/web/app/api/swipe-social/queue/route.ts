import { getServerAuthSession } from "@/server/auth";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@karakeep/db";
import { bookmarks, bookmarkLinks, swipeSocialArchives, swipeSocialCharges } from "@karakeep/db/schema";
import { getSocialConfig } from "@karakeep/shared-server";
import { canReserveSocial, instagramPostUrl, utcMonth } from "@karakeep/shared/swipe/socialArchive";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request) {
  // A custom non-simple header is required; do not enable cross-origin CORS.
  const site=request.headers.get("sec-fetch-site");
  if(request.headers.get("x-swipe-archive")!=="1" || (site && site!=="same-origin"))return Response.json({error:"Invalid request origin"},{status:403,headers});
  const session=await getServerAuthSession();
  if(!session?.user?.id)return Response.json({error:"Sign in required"},{status:401,headers});
  const config=getSocialConfig();
  if(config?.owner!==session.user.id)return Response.json({error:"Instagram archiving is disabled"},{status:403,headers});
  let ids:unknown;
  try {
    const reader=request.body?.getReader();
    if(!reader)throw new Error();
    const chunks:Uint8Array[]=[];let n=0;
    try {for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>16384)throw new Error();chunks.push(value);}}
    finally{await reader.cancel().catch(()=>{});}
    ids=JSON.parse(Buffer.concat(chunks).toString("utf8")).bookmarkIds;
  } catch{return Response.json({error:"Invalid archive selection"},{status:400,headers});}
  if(!Array.isArray(ids)||ids.length<1||ids.length>100||ids.some(id=>typeof id!=="string"||! /^[A-Za-z0-9_-]{1,100}$/.test(id)))return Response.json({error:"Select 1 to 100 bookmarks"},{status:400,headers});
  const uniqueIds=[...new Set<string>(ids)];
  const result=db.transaction(tx=>{
    const usage=tx.select({total:sql<number>`coalesce(sum(coalesce(${swipeSocialCharges.settledMicros},${swipeSocialCharges.reservedMicros})),0)`}).from(swipeSocialCharges).where(eq(swipeSocialCharges.month,utcMonth())).get()?.total??0;
    if(!canReserveSocial(usage))return {queued:0,skipped:uniqueIds.length,budgetLimit:true};
    let queued=0;
    for(const id of uniqueIds){
      const link=tx.select({url:bookmarkLinks.url}).from(bookmarks).innerJoin(bookmarkLinks,eq(bookmarks.id,bookmarkLinks.id)).where(and(eq(bookmarks.id,id),eq(bookmarks.userId,session.user.id),eq(bookmarks.archived,false))).get();
      const url=link&&instagramPostUrl(link.url);
      if(!url)continue;
      // Never replace an existing request or media. Ambiguous/failed jobs need separate recovery.
      const row=tx.insert(swipeSocialArchives).values({bookmarkId:id,url,status:"pending",updatedAt:new Date()}).onConflictDoNothing().run();
      queued+=row.changes;
    }
    return {queued,skipped:uniqueIds.length-queued,budgetLimit:false};
  },{behavior:"immediate"});
  return Response.json(result,{headers});
}
