import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), select: vi.fn(), icon: vi.fn() }));
vi.mock("@/server/auth", () => ({ getServerAuthSession: mocks.auth }));
vi.mock("@karakeep/db", () => ({ db: { select: mocks.select } }));
vi.mock("@/server/publicWebsiteIcon", () => ({ getPublicIcon: mocks.icon }));
import { GET } from "./route";

const request = (id = "owned") => new Request(`https://swipe.example/api/swipe-website-icon?id=${id}`);
const query = (rows: unknown[]) => {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ limit });
  mocks.select.mockReturnValue({ from: () => ({ innerJoin: () => ({ where }) }) });
  return where;
};
beforeEach(() => { vi.resetAllMocks(); });
describe("website icon route", () => {
  it("requires a session before querying saved URLs", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await GET(request())).status).toBe(404);
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.icon).not.toHaveBeenCalled();
  });
  it("does not fetch for an unknown/unowned or pending bookmark", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "owner" } });
    query([]);
    expect((await GET(request())).status).toBe(404);
    query([{url:"https://example.com/",crawlStatus:"pending"}]);
    expect((await GET(request())).status).toBe(404);
    expect(mocks.icon).not.toHaveBeenCalled();
  });
  it("derives the lookup from the authenticated bookmark, not request URL parameters", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "owner" } });
    query([{url:"https://hims.com/",crawlStatus:"success"}]);
    mocks.icon.mockResolvedValue(new Uint8Array([1,2,3]));
    const response = await GET(request("owned&url=https://evil.com/"));
    expect(response.status).toBe(200);
    expect(mocks.icon).toHaveBeenCalledWith("https://hims.com/");
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("private");
  });
});
