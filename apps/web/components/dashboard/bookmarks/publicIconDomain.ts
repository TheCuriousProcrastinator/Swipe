// Limit external lookups to ordinary public homepage domains, never full URLs,
// credentials, query strings, paths, private suffixes or tenant subdomains.
export function publicIconDomain(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port || u.pathname !== "/" || u.search || u.hash) return null;
    const host = u.hostname.replace(/^www\./, "");
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|org|net|edu|gov|io|ai|co|app|dev|design|club|so|me|us|uk|de|fr|ca|au|nl|se|ch|it|es|jp|in)$/.test(host)) return null;
    if (host.startsWith("xn--")) return null;
    return host;
  } catch { return null; }
}
