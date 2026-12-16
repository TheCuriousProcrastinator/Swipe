export const DEFAULT_SAMPLE = "Good design is good business.\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 !?&@#";
export const MIN_LINE_HEIGHT = 1.5;
export const MAX_LINE_HEIGHT = 3;
export const DEFAULT_LINE_HEIGHT = 2;

// Retain original values, including URLs and any extra colons. Metadata is text, not HTML.
export function fontMetadataRows(content: string | null | undefined) {
  return (content ?? "").split("\n").filter(line => line.trim()).map(line => {
    const separator = line.indexOf(": ");
    return separator > 0 ? {label: line.slice(0,separator), value: line.slice(separator + 2)} : {label: "Metadata",value: line};
  });
}
