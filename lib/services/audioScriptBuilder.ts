/**
 * Audio Script Builder
 *
 * Transforms a devotional record into 6 audio section scripts for ElevenLabs TTS.
 * Each section is independently generable so bad sections can be re-done without
 * re-generating the entire devotional.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export const SECTION_ORDER = ['INTRO', 'SCRIPTURE', 'REFLECTION', 'EXPOSITION', 'PRAYER', 'OUTRO'] as const;
export type SectionName = (typeof SECTION_ORDER)[number];

export interface AudioSection {
  section: SectionName;
  sectionIndex: number;
  /** Text with optional SSML `<break>` tags, sent to ElevenLabs. */
  scriptText: string;
  /** Pre-split sentences (SSML stripped) for timestamp mapping. */
  sentences: string[];
}

/** The devotional fields the script builder actually needs. */
export interface DevotionalInput {
  scripture: string;
  verses: string[];
  reflectionQuestions: string[];
  content: string;
  title: string;
  prayer: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const OUTRO_TEXT =
  'Thank you for spending this time with us today. ' +
  "May God's peace and guidance be with you as you go through the rest of your day. " +
  'Join us again tomorrow as we continue this journey of faith together. ' +
  'Until then, stay encouraged, and rooted in his Word.';

// ---------------------------------------------------------------------------
// Helpers — Scripture reference → spoken form
// ---------------------------------------------------------------------------

const NUMBER_WORD: Record<string, string> = {
  '1': 'First',
  '2': 'Second',
  '3': 'Third',
};

/**
 * Convert a scripture reference like "Psalms 73:21-24" into a spoken string:
 * "Psalms chapter 73 verses 21 to 24".
 */
export function scriptureToSpoken(reference: string): string {
  if (!reference || reference === 'Scripture Reading') {
    return 'Scripture Reading';
  }

  // Match patterns: "1 John 4:9-16", "Psalms 73:21-24", "Romans 8:28"
  const match = reference.match(
    /^([1-3]?\s*[A-Za-z\s]+?)\s+(\d+)(?:\s*:\s*(\d+)[ab]?(?:\s*[-–—]\s*(\d+)[ab]?)?)?$/
  );

  if (!match) return reference;

  let book = match[1].trim();
  const chapter = match[2];
  const startVerse = match[3];
  const endVerse = match[4];

  // Handle numbered books: "1 John" → "First John"
  const numMatch = book.match(/^([1-3])\s+(.+)$/);
  if (numMatch) {
    book = `${NUMBER_WORD[numMatch[1]] || numMatch[1]} ${numMatch[2]}`;
  }

  let spoken = `${book} chapter ${chapter}`;

  if (startVerse) {
    if (endVerse && endVerse !== startVerse) {
      spoken += ` verses ${startVerse} to ${endVerse}`;
    } else {
      spoken += ` verse ${startVerse}`;
    }
  }

  return spoken;
}

// ---------------------------------------------------------------------------
// Helpers — Sentence splitting
// ---------------------------------------------------------------------------

/**
 * Strip SSML `<break … />` tags from text, collapsing whitespace.
 */
export function stripSSML(text: string): string {
  return text
    .replace(/<break\s[^>]*\/>/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Split text into sentences. Handles:
 * - Period, question mark, exclamation mark endings
 * - Skips ellipsis "..." (not a sentence break)
 * - Ignores SSML tags
 */
function splitSentences(text: string): string[] {
  // First strip SSML tags
  const clean = stripSSML(text);

  if (!clean) return [];

  // Split on clause/sentence-ending punctuation (.?!;:,—) followed by a space or end of string.
  // Negative lookbehind avoids splitting on "..." (ellipsis).
  // Splits even if the next word starts with a lowercase letter (e.g. after a comma).
  const raw = clean.split(/(?<=[.?!;:,—])(?<!\.\.\.)(?:\s+)(?=[a-zA-Z"'"\u201C]|$)/);

  return raw
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// ---------------------------------------------------------------------------
// Section builders
// ---------------------------------------------------------------------------

function buildIntro(d: DevotionalInput): string {
  const spoken = scriptureToSpoken(d.scripture);
  return (
    'Hello and welcome to today\'s devotional. ' +
    `Today's Scripture reading is taken from ${spoken}.`
  );
}

function buildScripture(d: DevotionalInput): string {
  if (!d.verses || d.verses.length === 0) {
    return 'The scripture reading for today is currently unavailable.';
  }

  // Strip leading verse numbers: "21 When my soul..." → "When my soul..."
  return d.verses
    .map((v) => v.replace(/^\d+\s+/, '').trim())
    .filter((v) => v.length > 0)
    .join(' ');
}

function buildReflection(d: DevotionalInput): string {
  if (!d.reflectionQuestions || d.reflectionQuestions.length === 0) {
    return (
      "Let's now take a moment to reflect on God's Word." +
      ' <break time="1.5s" />' +
      ' Feel free to hit pause, as you reflect, before continuing.'
    );
  }

  const parts: string[] = [
    "Let's now take a moment to reflect on God's Word as we consider these questions:",
    '<break time="1.5s" />',
  ];

  d.reflectionQuestions.forEach((q, i) => {
    parts.push(q);
    if (i < d.reflectionQuestions.length - 1) {
      parts.push('<break time="1.0s" />');
    }
  });

  parts.push('<break time="1.5s" />');
  parts.push('Feel free to hit pause, as you reflect on these questions, before continuing.');

  return parts.join('\n');
}

function buildExposition(d: DevotionalInput): string {
  const title = (d.title || 'Daily Reflection').replace(/:/g, ' ');
  const intro = `Today's devotional reading is entitled, "${title}".`;

  if (!d.content) {
    return intro;
  }

  // Split content into paragraphs (double newline separated)
  const paragraphs = d.content
    .split(/\n\n+/)
    .map((p) => p.replace(/\n/g, ' ').replace(/:/g, ' ').trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0) {
    return intro;
  }

  const parts: string[] = [intro, '<break time="1.5s" />'];

  paragraphs.forEach((p, i) => {
    parts.push(p);
    if (i < paragraphs.length - 1) {
      parts.push('<break time="1.0s" />');
    }
  });

  return parts.join('\n');
}

function buildPrayer(d: DevotionalInput): string {
  const prayer = (d.prayer || '').trim();

  if (!prayer) {
    return 'Let us pray. <break time="1.0s" /> Lord, guide us today. Amen.';
  }

  const parts: string[] = ['Let us pray.', '<break time="1.0s" />', prayer];

  // Append "Amen" if the prayer doesn't already end with it
  if (!/amen\.?\s*$/i.test(prayer)) {
    parts.push('<break time="0.5s" />');
    parts.push('Amen.');
  }

  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Build the 6 audio section scripts for a devotional.
 *
 * @param devotional - The devotional fields to build scripts from.
 * @param scriptOverrides - Optional admin-edited overrides per section name.
 *   If a key matches a section name, that text is used instead of auto-building.
 */
export function buildAudioSections(
  devotional: DevotionalInput,
  scriptOverrides?: Record<string, string> | null
): AudioSection[] {
  const builders: Record<SectionName, () => string> = {
    INTRO: () => buildIntro(devotional),
    SCRIPTURE: () => buildScripture(devotional),
    REFLECTION: () => buildReflection(devotional),
    EXPOSITION: () => buildExposition(devotional),
    PRAYER: () => buildPrayer(devotional),
    OUTRO: () => OUTRO_TEXT,
  };

  return SECTION_ORDER.map((section, sectionIndex) => {
    // Use override if available, otherwise auto-build
    let scriptText =
      scriptOverrides && scriptOverrides[section]
        ? scriptOverrides[section]
        : builders[section]();

    if (section === 'EXPOSITION') {
      scriptText = scriptText.replace(/:/g, ' ');
    }

    const sentences = splitSentences(scriptText);

    return {
      section,
      sectionIndex,
      scriptText,
      sentences,
    };
  });
}
