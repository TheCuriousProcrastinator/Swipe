export type UploadResult = { file: File; status: "added" | "duplicate" | "failed" | "cancelled"; bookmarkId?: string; error?: string };
export function summarizeUpload(rows: UploadResult[]) {
  const counts = {added:0, duplicate:0, failed:0, cancelled:0};
  for (const row of rows) counts[row.status]++;
  return counts;
}
export function uploadSummary(rows: UploadResult[]) {
  const c = summarizeUpload(rows);
  return [c.added && `${c.added} ${c.added === 1 ? "Piece" : "Pieces"} added`, c.duplicate && `${c.duplicate} ${c.duplicate === 1 ? "duplicate" : "duplicates"} skipped`, c.failed && `${c.failed} failed`, c.cancelled && `${c.cancelled} cancelled`].filter(Boolean).join(" · ");
}
