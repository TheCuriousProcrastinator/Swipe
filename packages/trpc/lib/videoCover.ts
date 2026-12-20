import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { assets, bookmarkAssets, bookmarks, AssetTypes } from "@karakeep/db/schema";
import { createAssetReadStream, deleteAsset, newAssetId, QuotaService, saveAsset } from "@karakeep/shared-server";
import type { AuthedContext } from "..";

export const videoCoverInput = z.object({bookmarkId:z.string(), expectedCoverId:z.string().nullable(), choice:z.discriminatedUnion("kind", [z.object({kind:z.literal("frame"), time:z.number().finite().min(0)}), z.object({kind:z.literal("reset")}), z.object({kind:z.literal("image"), data:z.string().max(7_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)})])});
const run = promisify(execFile);
const pending = new Set<string>();
export async function replaceVideoCover(ctx:AuthedContext, input:z.infer<typeof videoCoverInput>) {
  const userId=ctx.user.id, bookmarkId=input.bookmarkId;
  const key=userId+":"+bookmarkId;
  if(pending.has(key)) throw new TRPCError({code:"CONFLICT",message:"Thumbnail update already running"});
  pending.add(key);
  let dir:string|undefined, staged:string|undefined;
  try {
    const b=await ctx.db.query.bookmarks.findFirst({where:and(eq(bookmarks.id,bookmarkId),eq(bookmarks.userId,userId)),with:{asset:true,assets:true}});
    if(!b?.asset || b.asset.assetType!=="video") throw new TRPCError({code:"BAD_REQUEST",message:"Not an uploaded video"});
    const original=b.asset.assetId;
    const previous=b.assets.filter(a=>a.assetType===AssetTypes.ASSET_SCREENSHOT);
    if((previous[0]?.id??null)!==input.expectedCoverId) throw new TRPCError({code:"CONFLICT",message:"Thumbnail changed; reopen the video"});
    dir=await mkdtemp(join(tmpdir(),"swipe-cover-"));
    const video=join(dir,"video"), output=join(dir,"cover.png");
    await pipeline(await createAssetReadStream({userId,assetId:original}),createWriteStream(video));
    const probe=JSON.parse((await run("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=width,height:stream_side_data=rotation:format=duration","-of","json",video],{timeout:30000})).stdout);
    const stream=probe.streams?.[0];
    const duration=Number(probe.format?.duration);
    if(!stream?.width || !stream?.height || !Number.isFinite(duration) || duration<=0) throw new TRPCError({code:"BAD_REQUEST",message:"Invalid video metadata"});
    let width=Number(stream.width),height=Number(stream.height);
    if(Math.abs(Number(stream.side_data_list?.[0]?.rotation??0))%180===90) [width,height]=[height,width];
    const scale=Math.min(640/width,640/height,1); width=Math.max(2,Math.round(width*scale/2)*2); height=Math.max(2,Math.round(height*scale/2)*2);
    let source=video, seek:string[]=[];
    let filter="scale=640:640:force_original_aspect_ratio=decrease";
    if(input.choice.kind==="frame") {
      if(input.choice.time>=duration) throw new TRPCError({code:"BAD_REQUEST",message:"Frame is outside video duration"});
      seek=["-ss",String(input.choice.time)];
    } else if(input.choice.kind==="image") {
      const data=Buffer.from(input.choice.data,"base64");
      if(data.length>5*1024*1024 || !isCoverImage(data)) throw new TRPCError({code:"BAD_REQUEST",message:"Choose a JPEG, PNG or WebP under 5 MiB"});
      source=join(dir,"image"); await writeFile(source,data);
      filter=`scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`;
    }
    await run("ffmpeg",["-nostdin","-v","error","-protocol_whitelist","file,pipe",...seek,"-i",source,"-map","0:v:0","-frames:v","1","-vf",filter,"-threads","1",output],{timeout:60000});
    const data=await readFile(output);
    const quotaApproved=await QuotaService.checkStorageQuota(ctx.db,userId,data.length);
    const id=newAssetId(); staged=id;
    const fileName="screenshot.png",contentType="image/png";
    await saveAsset({userId,assetId:id,asset:data,metadata:{fileName,contentType},quotaApproved});
    const removed=ctx.db.transaction(tx=>{
      const current=tx.select().from(bookmarkAssets).where(eq(bookmarkAssets.id,bookmarkId)).get();
      const covers=tx.select().from(assets).where(and(eq(assets.bookmarkId,bookmarkId),eq(assets.userId,userId),eq(assets.assetType,AssetTypes.ASSET_SCREENSHOT))).all();
      if(current?.assetId!==original || current.assetType!=="video" || covers.map(a=>a.id).sort().join()!==previous.map(a=>a.id).sort().join()) throw new TRPCError({code:"CONFLICT",message:"Video or thumbnail changed"});
      tx.insert(assets).values({id,userId,bookmarkId,assetType:AssetTypes.ASSET_SCREENSHOT,fileName,contentType,size:data.length}).run();
      for(const cover of covers) tx.delete(assets).where(eq(assets.id,cover.id)).run();
      return covers;
    });
    staged=undefined;
    for(const cover of removed) await deleteAsset({userId,assetId:cover.id}).catch(e=>console.warn("Cover cleanup failed",e));
    return {id};
  } finally {
    if(staged) await deleteAsset({userId,assetId:staged}).catch(e=>console.warn("Cover cleanup failed",e));
    if(dir) await rm(dir,{recursive:true,force:true}).catch(e=>console.warn("Cover temp cleanup failed",e));
    pending.delete(key);
  }
}
export function isCoverImage(data:Buffer) {
  return data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || (data[0]===255 && data[1]===216 && data[2]===255) || (data.toString("ascii",0,4)==="RIFF" && data.toString("ascii",8,12)==="WEBP");
}
