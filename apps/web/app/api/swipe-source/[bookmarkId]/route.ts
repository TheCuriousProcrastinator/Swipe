import { getServerAuthSession } from "@/server/auth";
import { db } from "@karakeep/db";
import { queueSourceResearch, sourceResearchView } from "@karakeep/shared-server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const error=(message:string,status:number)=>Response.json({error:message},{status,headers});
type Context={params:Promise<{bookmarkId:string}>};
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
async function body(request:Request){
 const reader=request.body?.getReader();if(!reader)throw new Error("Missing body");
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192)throw new Error("Request too large");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export async function GET(_request:Request,{params}:Context){
 const owner=(await getServerAuthSession())?.user?.id;if(!owner)return error("Sign in required",401);
 const {bookmarkId}=await params;if(!validId(bookmarkId))return error("Image not found",404);
 const view=sourceResearchView(db,owner,bookmarkId);return view?Response.json(view,{headers}):error("Image not found",404);
}
export async function POST(request:Request,{params}:Context){
 const site=request.headers.get("sec-fetch-site");
 if(request.headers.get("x-swipe-source-discovery")!=="1"||(site&&site!=="same-origin"))return error("Invalid request origin",403);
 const owner=(await getServerAuthSession())?.user?.id;if(!owner)return error("Sign in required",401);
 const {bookmarkId}=await params;if(!validId(bookmarkId))return error("Image not found",404);
 let input:unknown;try{input=await body(request);}catch{return error("Invalid research request",400);}
 if(!input||typeof input!=="object"||!("assetId" in input)||!("query" in input)||!validId(input.assetId))return error("Invalid research request",400);
 const outcome=queueSourceResearch(db,owner,bookmarkId,input.assetId,input.query);
 if(outcome==="queued")return Response.json({queued:true},{status:202,headers});
 return outcome==="invalid"?error("Enter public search text up to 1000 characters",400):outcome==="disabled"?error("Source research is available only to the single configured account",403):outcome==="changed"?error("Image unavailable or changed",404):outcome==="limit"?error("Monthly source request limit reached",429):error(outcome==="busy"?"Another source request is active":"This image already has a native research request; no duplicate sent",409);
}
