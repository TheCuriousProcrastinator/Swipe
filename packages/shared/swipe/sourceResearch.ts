// Text research is distinct from historical reverse-image evidence.
import { sourceUrl, type SourceEvidence } from "./sourceDiscovery";
export const RESEARCH_MAX_QUERY = 1000;
export const RESEARCH_QUEUE_AGE = 24 * 60 * 60_000;
export const RESEARCH_RUNNING_AGE = 5 * 60_000;
export type NativeCandidate = {url:string; title:string};
export type NativeResult = {status:"candidates"|"no_candidates"; attribution:"unverified"; candidates:NativeCandidate[]; research_summary:string};
export type Research = {owner:string; query:string; phase:"queued"|"running"|"success"|"uncertain"; result?:NativeResult};
export type ResearchEvidence = SourceEvidence & {research?:Research};
export type ResearchView = {enabled:boolean; used:number; limit:number; status:"ready"|Research["phase"]; legacy:SourceEvidence|null; result:NativeResult|null};
export function publicResearchQuery(value:unknown):string|null {
 if(typeof value!=="string" || value.length>RESEARCH_MAX_QUERY) return null;
 const q=value.trim(); return q.length>0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(q) ? q : null;
}
export function parseNativeResult(value:unknown):NativeResult {
 if(!value || typeof value!=="object") throw new Error("Invalid native result");
 const v=value as Record<string,unknown>;
 if(v.attribution!=="unverified" || !["candidates","no_candidates"].includes(String(v.status)) || !Array.isArray(v.candidates) || v.candidates.length>20 || typeof v.research_summary!=="string" || v.research_summary.length>4000) throw new Error("Invalid native result");
 const candidates:NativeCandidate[]=[]; const seen=new Set<string>();
 for(const raw of v.candidates){
  if(!raw || typeof raw!=="object" || typeof raw.title!=="string" || raw.title.length>300) throw new Error("Invalid candidate");
  const checked=sourceUrl(raw.url); if(!checked)throw new Error("Invalid candidate URL");
  const url=new URL(checked); url.search="";url.hash="";
  if(!seen.has(url.href)){seen.add(url.href); candidates.push({url:url.href,title:raw.title.trim()||url.hostname});}
 }
 if((v.status==="candidates")!==Boolean(candidates.length))throw new Error("Inconsistent candidate result");
 return {status:candidates.length?"candidates":"no_candidates",attribution:"unverified",candidates,research_summary:v.research_summary};
}
export function researchExpired(phase:Research["phase"], updatedAt:Date, now:Date){
 const age=now.getTime()-updatedAt.getTime();
 return phase==="queued"?age>RESEARCH_QUEUE_AGE||updatedAt.toISOString().slice(0,7)!==now.toISOString().slice(0,7):phase==="running"?age>RESEARCH_RUNNING_AGE:false;
}
