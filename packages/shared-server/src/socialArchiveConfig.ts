import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import serverConfig from "@karakeep/shared/config";

export type SocialConfig = { owner: string; enabledAfter: number; token: string };
// This file is provisioned only on the host, not via a client mutation.
export function getSocialConfig(): SocialConfig | null {
  if (!serverConfig.dataDir || serverConfig.demoMode || serverConfig.degradedMode) return null;
  try {
    const file = path.join(serverConfig.dataDir, ".swipe-apify.json");
    const st = lstatSync(file);
    if (!st.isFile() || st.isSymbolicLink() || (st.mode & 0o077) !== 0 || st.size > 4096) return null;
    const data: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (typeof data !== "object" || data === null) return null;
    const { owner, enabledAfter, token } = data as Partial<SocialConfig>;
    if (typeof owner !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(owner) || typeof enabledAfter !== "number" || !Number.isSafeInteger(enabledAfter) || enabledAfter < 1 || typeof token !== "string" || !/^apify_api_[A-Za-z0-9_-]{10,200}$/.test(token)) return null;
    return { owner, enabledAfter, token };
  } catch { return null; }
}
