import {parseIntelligence} from './intelligence';

/** Enrich only the derived search document, never the original asset or tags. */
export function imageSearchContent(original: string | null | undefined, analysis: unknown): string | null | undefined {
  if (!analysis) return original;
  try {
    const data=parseIntelligence(analysis);
    return [original,data.description,...data.keywords,data.creative_insight,data.visible_text].filter(Boolean).join('\n');
  } catch {
    // Invalid historical metadata must not stop ordinary search indexing.
    return original;
  }
}
