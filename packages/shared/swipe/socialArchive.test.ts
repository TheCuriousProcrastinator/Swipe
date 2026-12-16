import { describe, it, expect } from "vitest";
import { instagramPostUrl, instagramCode, canReserveSocial, socialBackupWindow, utcMonth, SOCIAL_MONTH_CAP_MICROS, SOCIAL_JOB_CAP_MICROS } from "./socialArchive";
describe("Instagram archive selection",()=>{
  it("canonicalizes only ordinary HTTPS post URLs",()=>{
    expect(instagramPostUrl("https://instagram.com/reel/Ab_c-123/?igsh=tracking#fragment")).toBe("https://www.instagram.com/reel/Ab_c-123/");
    expect(instagramCode("https://www.instagram.com/p/Ab_c-123/")).toBe("Ab_c-123");
    for(const url of ["http://instagram.com/p/abcdef/","https://instagram.com.evil.example/p/abcdef/","https://evil.example@instagram.com/p/abcdef/","https://instagram.com:444/p/abcdef/","https://instagram.com/stories/abcdef/","https://instagram.com/p/abc%2fdef/","https://instagram.com/p/abcde/extra/"])expect(instagramPostUrl(url)).toBeNull();
  });
  it("normalizes plural reel paths without widening host or path permissions",()=>{
    expect(instagramPostUrl("https://www.instagram.com/reels/DdBb8aFMHv7/")).toBe("https://www.instagram.com/reel/DdBb8aFMHv7/");
    expect(instagramPostUrl("https://instagram.com/reels/Ab_c-123?igsh=tracking#fragment")).toBe("https://www.instagram.com/reel/Ab_c-123/");
    expect(instagramCode("https://instagram.com/reels/Ab_c-123/")).toBe("Ab_c-123");
    expect(instagramPostUrl("https://instagram.com/reels/")).toBeNull();
    expect(instagramPostUrl("https://instagram.com.evil.test/reels/Ab_c-123/")).toBeNull();
    expect(instagramPostUrl("https://instagram.com/reels/Ab_c-123/extra")).toBeNull();
    expect(instagramPostUrl("https://instagram.com/reels/Ab_c%2F123/")).toBeNull();
  });
  it("respects the Ninja backup window in both EST and EDT",()=>{
    expect(socialBackupWindow(new Date("2026-12-15T04:30:00Z"))).toBe(false);
    expect(socialBackupWindow(new Date("2026-12-15T04:31:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-12-15T05:00:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-12-15T08:59:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-12-15T09:00:00Z"))).toBe(false);
    expect(socialBackupWindow(new Date("2026-07-01T03:30:00Z"))).toBe(false);
    expect(socialBackupWindow(new Date("2026-07-01T03:31:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-07-01T04:00:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-07-01T07:59:00Z"))).toBe(true);
    expect(socialBackupWindow(new Date("2026-07-01T08:00:00Z"))).toBe(false);
  });
  it("reserves the full per-job cap and uses UTC months",()=>{
    expect(canReserveSocial(SOCIAL_MONTH_CAP_MICROS-SOCIAL_JOB_CAP_MICROS)).toBe(true);
    expect(canReserveSocial(SOCIAL_MONTH_CAP_MICROS-SOCIAL_JOB_CAP_MICROS+1)).toBe(false);
    expect(canReserveSocial(-1)).toBe(false);
    expect(canReserveSocial(NaN)).toBe(false);
    expect(utcMonth(new Date("2026-12-31T23:59:59Z"))).toBe("2026-12");
    expect(utcMonth(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01");
  });
});
