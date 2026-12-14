export function canStickContextualHeader(width: number, height: number, rowHeight: number, inlineSearch = false) {
  return width >= (inlineSearch ? 1280 : 1024) && height >= 640 && rowHeight > 0 && rowHeight <= 56;
}
