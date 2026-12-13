/** Swipe AI metadata contract. Never maps AI keywords to personal tags. */
export const INTELLIGENCE_MODEL = 'gpt-6.2-sol';
export const INTELLIGENCE_PROMPT_VERSION = 1;
export type IntelligenceResult = {description:string; keywords:string[]; creative_insight:string; visible_text:string};
export function parseIntelligence(value: unknown): IntelligenceResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid analysis');
  const a=value as Record<string,unknown>;
  const str=(k:string,max:number,required=false):string=>{
    const v=a[k];
    if(typeof v!=='string'||v.length>max||(required&&!v.trim())) throw new Error('Invalid '+k);
    return v.trim();
  };
  if(!Array.isArray(a.keywords)||a.keywords.length>15) throw new Error('Invalid keywords');
  const seen=new Set<string>(); const keywords:string[]=[];
  for(const raw of a.keywords){
    if(typeof raw!=='string'||raw.length>100||!raw.trim()) throw new Error('Invalid keyword');
    const k=raw.trim().replace(/\s+/g,' ').toLowerCase();
    if(!seen.has(k)){seen.add(k);keywords.push(k);}
  }
  return {description:str('description',1000,true),keywords,creative_insight:str('creative_insight',1000),visible_text:str('visible_text',8000)};
}
