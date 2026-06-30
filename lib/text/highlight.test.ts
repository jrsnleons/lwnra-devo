import { describe, it, expect } from 'vitest';
import { stripVerseNumbers, escapeRegExp, tokenizeHighlights } from './highlight';

describe('stripVerseNumbers', () => {
  it('removes a leading verse number', () => {
    expect(stripVerseNumbers('16 For God so loved the world')).toBe('For God so loved the world');
  });

  it('removes a leading number glued to the word', () => {
    expect(stripVerseNumbers('16For God so loved')).toBe('For God so loved');
  });

  it('splits an inline verse marker glued before the next capitalised word', () => {
    // Mirrors how selected <sup> verse numbers appear: digit glued to the
    // following capitalised word. A capital must immediately follow the digits.
    expect(stripVerseNumbers('loved the world.17That he gave')).toBe('loved the world. That he gave');
  });

  it('leaves an inline number alone when a space separates it from the next word', () => {
    // The lookahead requires a capital IMMEDIATELY after the digits, so a
    // spaced "17" reads as ordinary prose, not a verse marker.
    expect(stripVerseNumbers('loved the world. 17 That he gave')).toBe('loved the world. 17 That he gave');
  });

  it('collapses doubled spaces and trims', () => {
    expect(stripVerseNumbers('  3 Grace   and  peace  ')).toBe('Grace and peace');
  });

  it('leaves ordinary prose with numbers that are not verse markers untouched', () => {
    // No capital letter / quote follows, so the inline rule should not fire.
    expect(stripVerseNumbers('he was about 30 years old')).toBe('he was about 30 years old');
  });

  it('is a no-op for text with no verse numbers', () => {
    expect(stripVerseNumbers('Grace and peace to you')).toBe('Grace and peace to you');
  });
});

describe('escapeRegExp', () => {
  it('escapes regex metacharacters', () => {
    expect(escapeRegExp('a.b*c(d)')).toBe('a\\.b\\*c\\(d\\)');
  });

  it('leaves plain text unchanged', () => {
    expect(escapeRegExp('hello world')).toBe('hello world');
  });
});

describe('tokenizeHighlights', () => {
  it('returns one unmatched segment when there are no highlights', () => {
    expect(tokenizeHighlights('hello world', [])).toEqual([{ text: 'hello world', matched: false }]);
  });

  it('marks a whole-word match and surrounds it with unmatched text', () => {
    expect(tokenizeHighlights('I love grace', ['love'])).toEqual([
      { text: 'I ', matched: false },
      { text: 'love', matched: true },
      { text: ' grace', matched: false },
    ]);
  });

  it('does NOT match inside a larger word (love must not light up beloved)', () => {
    expect(tokenizeHighlights('the beloved disciple', ['love'])).toEqual([
      { text: 'the beloved disciple', matched: false },
    ]);
  });

  it('matches case-insensitively but preserves original casing', () => {
    expect(tokenizeHighlights('Grace abounds', ['grace'])).toEqual([
      { text: 'Grace', matched: true },
      { text: ' abounds', matched: false },
    ]);
  });

  it('prefers the longest highlight when phrases overlap', () => {
    const segs = tokenizeHighlights('amazing grace today', ['grace', 'amazing grace']);
    expect(segs).toEqual([
      { text: 'amazing grace', matched: true },
      { text: ' today', matched: false },
    ]);
  });

  it('handles highlights containing regex metacharacters literally', () => {
    expect(tokenizeHighlights('cost is $5 today', ['$5'])).toEqual([
      { text: 'cost is ', matched: false },
      { text: '$5', matched: true },
      { text: ' today', matched: false },
    ]);
  });

  it('matches multiple occurrences', () => {
    const segs = tokenizeHighlights('grace and grace', ['grace']);
    expect(segs.filter((s) => s.matched)).toHaveLength(2);
    expect(segs.map((s) => s.text).join('')).toBe('grace and grace');
  });

  it('always reconstructs the original text when joined', () => {
    const text = 'For God so loved the world that he gave his Son';
    const segs = tokenizeHighlights(text, ['loved', 'Son']);
    expect(segs.map((s) => s.text).join('')).toBe(text);
  });
});
