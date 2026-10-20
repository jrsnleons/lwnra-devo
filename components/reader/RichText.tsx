"use client";

import React from 'react';
import { tokenizeHighlights } from '@/lib/text/highlight';

const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah',
  'Esther', 'Job', 'Psalms', 'Psalm', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah',
  'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum',
  'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians',
  'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy',
  'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
];

// "Romans 8:28", "Psalm 23", "1 John 4:9–12". Built once; split() with a
// capturing group keeps the references in the output.
const REFERENCE = new RegExp(
  `(\\b(?:${BOOKS.join('|')})\\s+\\d{1,3}(?::\\d{1,3})?(?:\\s*[-–—]\\s*\\d{1,3}(?::\\d{1,3})?)?\\b)`,
  'g'
);
const isReference = (s: string) => new RegExp(`^${REFERENCE.source}$`).test(s);

/** Bracketed translator notes, e.g. "[or servant]", set quieter than the text. */
function withNotes(text: string, key: string) {
  return text.split(/(\[[^\]]+\])/).map((part, i) =>
    part.startsWith('[') && part.endsWith(']') ? (
      <span key={`${key}-n${i}`} className="font-r-sans text-[0.8em] text-r-ink-2">{part}</span>
    ) : (
      <React.Fragment key={`${key}-t${i}`}>{part}</React.Fragment>
    )
  );
}

export interface RichTextProps {
  text: string;
  highlights: string[];
  onReference?: (reference: string) => void;
  onRemoveHighlight: (text: string) => void;
}

/**
 * Devotional text with the reader's highlights marked and Bible references
 * turned into buttons that open the passage.
 */
export default function RichText({ text, highlights, onReference, onRemoveHighlight }: RichTextProps) {
  const parts = text.split(REFERENCE);

  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (onReference && isReference(part)) {
          return (
            <button
              key={i}
              type="button"
              onClick={() => onReference(part)}
              className="inline font-[inherit] text-r-gold-ink underline decoration-r-gold/50 decoration-1 underline-offset-[3px] hover:decoration-r-gold-ink"
            >
              {part}
            </button>
          );
        }
        if (highlights.length === 0) return withNotes(part, String(i));
        return tokenizeHighlights(part, highlights).map((seg, j) =>
          seg.matched ? (
            <mark
              key={`${i}-${j}`}
              className="r-hl"
              role="button"
              tabIndex={0}
              title="Remove highlight"
              aria-label={`Highlighted: ${seg.text}. Activate to remove the highlight.`}
              onClick={() => onRemoveHighlight(seg.text)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onRemoveHighlight(seg.text);
                }
              }}
            >
              {seg.text}
            </mark>
          ) : (
            withNotes(seg.text, `${i}-${j}`)
          )
        );
      })}
    </>
  );
}

/** Splits a devotional body into paragraphs, whether it uses blank lines or single breaks. */
export function paragraphs(text: string): string[] {
  const trimmed = (text || '').trim();
  if (!trimmed) return [];
  const byBlank = trimmed.split(/\n\s*\n/);
  const parts = byBlank.length > 1 ? byBlank : trimmed.split(/\n/);
  return parts.map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
}

/** Lowercased letters and digits only, for matching narration to the page. */
export function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
