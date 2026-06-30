// Pure text helpers for the devotional reader — verse-number cleanup and the
// highlight tokenizer. Extracted from DevotionalClientWrapper so the regex-heavy
// logic is unit-testable in isolation. No React, no DOM.

/**
 * Strip Bible verse numbers that get glued into a copied/selected verse string
 * (the on-page verses render inline <sup> numbers). Produces clean prose for
 * sharing, e.g. "16For God so loved...17that he gave" → "For God so loved...".
 */
export function stripVerseNumbers(text: string): string {
  return text
    // Leading verse number: "16 For God..." → "For God..."
    .replace(/^\s*\d{1,3}\s*/, '')
    // Inline markers glued before the next verse's first word/quote.
    .replace(/([.,;:!?”"'’)\s])\s*\d{1,3}(?=[A-Z“"'’(])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Escape a string for safe literal use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
}

export type HighlightSegment = { text: string; matched: boolean };

/**
 * Split `text` into matched / unmatched segments against a set of highlight
 * phrases, matching only at word boundaries so highlighting "love" never
 * lights up "beloved".
 *
 * Implemented WITHOUT regex lookbehind (Safari only supports it from iOS 16.4,
 * and a throw would break all highlight rendering). Highlights are matched
 * longest-first for greedy, stable matching.
 *
 * Returns a single unmatched segment when there is nothing to highlight, so the
 * caller can always map over the result uniformly.
 */
export function tokenizeHighlights(text: string, highlights: string[]): HighlightSegment[] {
  if (!highlights.length) return [{ text, matched: false }];

  const escaped = [...highlights]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .filter(Boolean);

  if (escaped.length === 0) return [{ text, matched: false }];

  const isWordChar = (ch: string) => /[A-Za-z0-9]/.test(ch);
  const hlRegex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const segments: HighlightSegment[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = hlRegex.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const before = start > 0 ? text[start - 1] : '';
    const after = end < text.length ? text[end] : '';
    const atWordBoundary = !isWordChar(before) && !isWordChar(after);
    if (atWordBoundary) {
      if (start > lastIndex) segments.push({ text: text.slice(lastIndex, start), matched: false });
      segments.push({ text: m[0], matched: true });
      lastIndex = end;
    }
    if (hlRegex.lastIndex === start) hlRegex.lastIndex++; // guard against zero-width loops
  }
  if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), matched: false });

  return segments;
}
