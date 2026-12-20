export function intelligenceStatus(status: string | undefined, hasResult: boolean, manual: boolean, automatic: boolean | undefined, waiting: boolean) {
  if (hasResult) return "Analyzed";
  if (status === "running") return "Analyzing";
  if (status === "failure" || status === "uncertain") return "Retry needed";
  if (status !== "pending") return "Not analyzed";
  if (!manual && automatic === undefined) return "Checking status";
  if (!manual && !automatic) return "Not analyzed";
  return waiting ? "Waiting" : "Queued";
}
