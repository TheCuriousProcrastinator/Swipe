import { describe, it, expect } from "vitest";
import { uploadSummary, type UploadResult } from "./uploadResults";
const row = (status: UploadResult["status"]): UploadResult => ({file: {} as File,status});
describe("upload report", () => {
  it("counts mixed batches", () => expect(uploadSummary([...Array.from({length:5},()=>row("added")),...Array.from({length:4},()=>row("duplicate"))])).toBe("5 Pieces added · 4 duplicates skipped"));
  it("counts all duplicates", () => expect(uploadSummary([row("duplicate"),row("duplicate")])).toBe("2 duplicates skipped"));
  it("reports failures and cancellations", () => expect(uploadSummary([row("failed"),row("cancelled")])).toBe("1 failed · 1 cancelled"));
});
