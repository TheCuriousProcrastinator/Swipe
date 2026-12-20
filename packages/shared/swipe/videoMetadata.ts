export function videoDuration(metadata: string | null | undefined): number | null {
  try {
    const raw = JSON.parse(metadata ?? "null")?.format?.duration;
    if (typeof raw !== "number" && (typeof raw !== "string" || !raw.trim())) return null;
    const seconds = Number(raw);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
  } catch { return null; }
}
export function formatVideoDuration(seconds: number): string {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const tail = String(total % 60).padStart(2, "0");
  return minutes >= 60 ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${tail}` : `${minutes}:${tail}`;
}
