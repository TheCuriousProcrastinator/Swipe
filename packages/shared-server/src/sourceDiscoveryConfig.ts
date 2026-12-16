import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import serverConfig from "@karakeep/shared/config";
export function getSourceDiscoveryConfig(): {owner:string; key:string} | null {
  if(!serverConfig.dataDir || serverConfig.demoMode || serverConfig.degradedMode) return null;
  try {
    const f=path.join(serverConfig.dataDir,".swipe-vision.json"), s=lstatSync(f);
    if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)!==0||s.size>4096)return null;
    const {owner,key}=JSON.parse(readFileSync(f,"utf8"));
    if(typeof owner!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(owner)||typeof key!=="string"||!/^AIza[A-Za-z0-9_-]{20,100}$/.test(key))return null;
    return {owner,key};
  } catch {return null;}
}
