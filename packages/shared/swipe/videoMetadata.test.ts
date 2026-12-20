import { describe, expect, it } from "vitest";
import { videoDuration, formatVideoDuration } from "./videoMetadata";
describe("video metadata", () => {
  it("reads existing ffprobe metadata", () => expect(videoDuration('{"format":{"duration":"62.5"}}')).toBe(62.5));
  it("rejects invalid metadata", () => { for (const value of [null, "bad", '{}', '{"format":{"duration":"N/A"}}', '{"format":{"duration":-1}}']) expect(videoDuration(value)).toBeNull(); });
  it("formats durations", () => { expect(formatVideoDuration(62.5)).toBe("1:02"); expect(formatVideoDuration(3661)).toBe("1:01:01"); });
});
