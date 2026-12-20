import { prisma } from '../db';
import type { ProviderId } from '../translations';
import { getBibleSettings } from './translationSettings';

// Both providers are free and need no auth. Which one is used, and which
// translations are fetched, is chosen in the admin (System > Bible text).
const BOLLS_BASE_URL = 'https://bolls.life';
const GETBIBLE_BASE_URL = 'https://api.getbible.net/v2';

export type Translation = string;

// Canonical book name to Bolls.life book ID mapping (1-66)
const BOOK_MAP: Record<string, number> = {
  // Old Testament
  'genesis': 1, 'gen': 1,
  'exodus': 2, 'exod': 2, 'ex': 2,
  'leviticus': 3, 'lev': 3,
  'numbers': 4, 'num': 4,
  'deuteronomy': 5, 'deut': 5, 'dt': 5,
  'joshua': 6, 'josh': 6,
  'judges': 7, 'judg': 7,
  'ruth': 8,
  '1 samuel': 9, '1samuel': 9, '1 sam': 9, '1sam': 9, 'i samuel': 9,
  '2 samuel': 10, '2samuel': 10, '2 sam': 10, '2sam': 10, 'ii samuel': 10,
  '1 kings': 11, '1kings': 11, '1 kgs': 11, 'i kings': 11,
  '2 kings': 12, '2kings': 12, '2 kgs': 12, 'ii kings': 12,
  '1 chronicles': 13, '1chronicles': 13, '1 chr': 13, '1 chron': 13, 'i chronicles': 13,
  '2 chronicles': 14, '2chronicles': 14, '2 chr': 14, '2 chron': 14, 'ii chronicles': 14,
  'ezra': 15,
  'nehemiah': 16, 'neh': 16,
  'esther': 17, 'esth': 17,
  'job': 18,
  'psalm': 19, 'psalms': 19, 'ps': 19, 'psa': 19,
  'proverbs': 20, 'prov': 20, 'pro': 20,
  'ecclesiastes': 21, 'eccl': 21, 'eccles': 21, 'ecc': 21,
  'song of solomon': 22, 'song of songs': 22, 'song': 22, 'sos': 22, 'ss': 22,
  'isaiah': 23, 'isa': 23,
  'jeremiah': 24, 'jer': 24,
  'lamentations': 25, 'lam': 25,
  'ezekiel': 26, 'ezek': 26, 'eze': 26,
  'daniel': 27, 'dan': 27,
  'hosea': 28, 'hos': 28,
  'joel': 29,
  'amos': 30,
  'obadiah': 31, 'obad': 31,
  'jonah': 32,
  'micah': 33, 'mic': 33,
  'nahum': 34, 'nah': 34,
  'habakkuk': 35, 'hab': 35,
  'zephaniah': 36, 'zeph': 36,
  'haggai': 37, 'hag': 37,
  'zechariah': 38, 'zech': 38, 'zec': 38,
  'malachi': 39, 'mal': 39,
  // New Testament
  'matthew': 40, 'matt': 40, 'mat': 40, 'mt': 40,
  'mark': 41, 'mk': 41,
  'luke': 42, 'lk': 42,
  'john': 43, 'jn': 43,
  'acts': 44, 'act': 44,
  'romans': 45, 'rom': 45, 'ro': 45,
  '1 corinthians': 46, '1corinthians': 46, '1 cor': 46, '1cor': 46, 'i corinthians': 46,
  '2 corinthians': 47, '2corinthians': 47, '2 cor': 47, '2cor': 47, 'ii corinthians': 47,
  'galatians': 48, 'gal': 48,
  'ephesians': 49, 'eph': 49,
  'philippians': 50, 'phil': 50, 'php': 50,
  'colossians': 51, 'col': 51,
  '1 thessalonians': 52, '1thessalonians': 52, '1 thess': 52, '1thess': 52, 'i thessalonians': 52,
  '2 thessalonians': 53, '2thessalonians': 53, '2 thess': 53, '2thess': 53, 'ii thessalonians': 53,
  '1 timothy': 54, '1timothy': 54, '1 tim': 54, '1tim': 54, 'i timothy': 54,
  '2 timothy': 55, '2timothy': 55, '2 tim': 55, '2tim': 55, 'ii timothy': 55,
  'titus': 56, 'tit': 56,
  'philemon': 57, 'phlm': 57, 'phm': 57,
  'hebrews': 58, 'heb': 58,
  'james': 59, 'jas': 59,
  '1 peter': 60, '1peter': 60, '1 pet': 60, '1pet': 60, 'i peter': 60,
  '2 peter': 61, '2peter': 61, '2 pet': 61, '2pet': 61, 'ii peter': 61,
  '1 john': 62, '1john': 62, '1 jn': 62, '1jn': 62, 'i john': 62,
  '2 john': 63, '2john': 63, '2 jn': 63, '2jn': 63, 'ii john': 63,
  '3 john': 64, '3john': 64, '3 jn': 64, '3jn': 64, 'iii john': 64,
  'jude': 65,
  'revelation': 66, 'rev': 66, 'revelations': 66,
};

export interface ParsedScripture {
  bookId: number;
  chapter: number;
  startVerse: number;
  /** Chapter the passage ends in; equals `chapter` unless it spans chapters ("Acts 7:54 to 8:3"). */
  endChapter: number;
  endVerse: number;
}

export function parseScriptureReference(reference: string): ParsedScripture | null {
  if (!reference || reference === 'Scripture Reading') return null;

  // Match "1 John 4:9-16", "Psalm 23:1-6", "Romans 8:28", "John 3", and cross-chapter
  // ranges such as "Acts 7:54 to 8:3" / "Acts 7:54-8:3" (separator: - – — to through thru).
  const match = reference.trim().match(
    // A trailing "a"/"b" on a verse ("Micah 5:1-5a") means part of that verse; the whole verse is fetched.
    /^([1-3]?\s*[A-Za-z\s]+?)\s+(\d+)(?:\s*:\s*(\d+)[ab]?(?:\s*(?:[-–—]|to|through|thru)\s*(\d+)(?:\s*:\s*(\d+))?[ab]?)?)?$/i
  );

  if (!match) return null;

  const bookName = match[1].trim().toLowerCase().replace(/\s+/g, ' ');
  const chapter = parseInt(match[2], 10);
  const startVerse = match[3] ? parseInt(match[3], 10) : 1;

  let endChapter = chapter;
  let endVerse: number;
  if (match[5]) {
    endChapter = parseInt(match[4], 10);
    endVerse = parseInt(match[5], 10);
  } else if (match[4]) {
    endVerse = parseInt(match[4], 10);
  } else {
    endVerse = match[3] ? startVerse : 999;
  }

  if (endChapter < chapter) return null;

  const bookId = BOOK_MAP[bookName];
  if (!bookId) return null;

  return { bookId, chapter, startVerse, endChapter, endVerse };
}

interface ChapterVerse {
  verse: number;
  text: string;
}

/** The URL for one chapter and how to read the provider's reply. */
function chapterRequest(provider: ProviderId, translation: string, bookId: number, chapter: number): {
  url: string;
  read: (json: any) => ChapterVerse[];
} {
  if (provider === 'getbible') {
    return {
      url: `${GETBIBLE_BASE_URL}/${translation.toLowerCase()}/${bookId}/${chapter}.json`,
      read: json => (Array.isArray(json?.verses) ? json.verses : []),
    };
  }
  return {
    url: `${BOLLS_BASE_URL}/get-chapter/${translation}/${bookId}/${chapter}/`,
    read: json => (Array.isArray(json) ? json : []),
  };
}

// Resilience knobs for the upstream provider. The cron + CMS fetch
// paths are the only place an outage actually bites — already-cached verses
// are served from our own DB. So we (1) retry transient failures with backoff
// and a hard timeout, and (2) fall back to last-known-good text we already
// stored for the same passage on the failure path (see findLastKnownGood).
const FETCH_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 600;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A provider failure that is worth retrying (network/timeout/5xx/429). */
class RetryableBollsError extends Error {}

/**
 * Fetch a chapter from the chosen provider with a per-attempt timeout and exponential
 * backoff on transient failures. 4xx responses (other than 429) are treated as
 * permanent — retrying a 404 for a nonexistent passage just wastes time.
 */
async function fetchChapterFromBolls(
  provider: ProviderId,
  translation: string,
  bookId: number,
  chapter: number
): Promise<ChapterVerse[]> {
  const { url, read } = chapterRequest(provider, translation, bookId, chapter);
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        const msg = `${provider} API error: ${response.status} for ${translation} ${bookId}:${chapter}`;
        // 5xx and 429 are transient; other 4xx are permanent.
        if (response.status >= 500 || response.status === 429) {
          throw new RetryableBollsError(msg);
        }
        throw new Error(msg);
      }

      return read(await response.json());
    } catch (err) {
      lastError = err;
      // AbortError (timeout) and network TypeErrors are retryable; an explicit
      // non-retryable Error (permanent 4xx) is not.
      const retryable =
        err instanceof RetryableBollsError ||
        (err instanceof Error && err.name === 'AbortError') ||
        err instanceof TypeError;

      if (!retryable || attempt === MAX_ATTEMPTS) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error(
            `${provider} request timed out after ${FETCH_TIMEOUT_MS}ms for ${translation} ${bookId}:${chapter}`
          );
        }
        throw err;
      }

      // Exponential backoff: 600ms, 1200ms, ...
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    } finally {
      clearTimeout(timer);
    }
  }

  // Unreachable (loop either returns or throws), but satisfies the type checker.
  throw lastError instanceof Error ? lastError : new Error(`${provider} fetch failed`);
}

/**
 * Fetch a specific verse range and return formatted text. Uses the provider
 * chosen in the admin unless one is passed (the admin's "test" does).
 */
export async function fetchVerses(
  translation: Translation,
  bookId: number,
  chapter: number,
  startVerse: number,
  endVerse: number,
  provider?: ProviderId,
  endChapter: number = chapter
): Promise<string> {
  const chosen = provider ?? (await getBibleSettings()).provider;

  // Cross-chapter passage ("Acts 7:54 to 8:3"): first chapter from startVerse to
  // its end, whole middle chapters, last chapter up to endVerse.
  if (endChapter > chapter) {
    const parts: string[] = [];
    for (let c = chapter; c <= endChapter; c++) {
      parts.push(
        await fetchVerses(
          translation,
          bookId,
          c,
          c === chapter ? startVerse : 1,
          c === endChapter ? endVerse : 999,
          chosen
        )
      );
    }
    return parts.join('\n');
  }

  const chapterData = await fetchChapterFromBolls(chosen, translation, bookId, chapter);

  const filteredVerses = chapterData.filter(
    v => v.verse >= startVerse && v.verse <= endVerse
  );

  if (filteredVerses.length === 0) {
    throw new Error(`No verses found for ${translation} ${bookId}:${chapter}:${startVerse}-${endVerse}`);
  }

  // Format as "verseNum text" per line, matching the existing verse display style
  return filteredVerses
    .map(v => {
      // Replace <br> tags and any inline newlines with a single space
      let cleanText = v.text.replace(/<br\s*\/?>/gi, ' ');
      cleanText = cleanText.replace(/[\r\n]+/g, ' ');
      cleanText = cleanText.replace(/<[^>]+>/g, '').trim();
      // Normalize multiple consecutive spaces to a single space
      cleanText = cleanText.replace(/\s+/g, ' ');
      return `${v.verse} ${cleanText}`;
    })
    .join('\n');
}

/**
 * Fetch and cache scripture verses for a devotional across all translations
 */
export interface ScriptureFetchResult {
  reference: string;
  /** Whether the reference could be parsed into a book/chapter/verse range. */
  parsed: boolean;
  /** Translations fetched and cached on this run. */
  succeeded: Translation[];
  /** Translations already cached (left untouched). */
  skipped: Translation[];
  /** Translations that errored while fetching. */
  failed: Translation[];
}

/** True when the devotional ends up with no usable verse text for any translation. */
export function isScriptureFetchEmpty(r: ScriptureFetchResult): boolean {
  return !r.parsed || (r.succeeded.length === 0 && r.skipped.length === 0);
}

export async function fetchAndCacheScripture(devotionalId: string, reference: string): Promise<ScriptureFetchResult> {
  const result: ScriptureFetchResult = { reference, parsed: false, succeeded: [], skipped: [], failed: [] };

  const parsed = parseScriptureReference(reference);
  if (!parsed) {
    console.log(`Could not parse scripture reference: "${reference}" for devotional ${devotionalId}`);
    return result;
  }
  result.parsed = true;

  const { bookId, chapter, startVerse, endChapter, endVerse } = parsed;
  const { translations, provider } = await getBibleSettings();

  for (const translation of translations) {
    try {
      // Check if already cached
      const existing = await prisma.scriptureVerse.findUnique({
        where: {
          devotionalId_translation: {
            devotionalId,
            translation,
          },
        },
      });

      if (existing) {
        result.skipped.push(translation);
        continue;
      }

      const verseText = await fetchVerses(translation, bookId, chapter, startVerse, endVerse, provider, endChapter);

      await prisma.scriptureVerse.upsert({
        where: {
          devotionalId_translation: {
            devotionalId,
            translation,
          },
        },
        update: { verseText, reference },
        create: {
          devotionalId,
          translation,
          reference,
          verseText,
        },
      });

      result.succeeded.push(translation);
      console.log(`Cached ${translation} for "${reference}" (devotional: ${devotionalId})`);
    } catch (error: any) {
      result.failed.push(translation);
      console.error(`Failed to fetch ${translation} for "${reference}": ${error.message}`);
    }

    // Small delay between requests to be respectful to the API
    await new Promise(resolve => setTimeout(resolve, 300));
  }

  return result;
}

/**
 * Fetch all translations for a reference WITHOUT touching the database. Used by
 * the CMS "fetch verses" action so the editor can preview/fill verse text
 * before the admin saves. Returns the verse text per translation plus any
 * per-translation errors. Throws only if the reference itself is unparseable.
 */
export async function fetchScriptureTranslations(reference: string): Promise<{
  verses: Partial<Record<Translation, string>>;
  errors: Partial<Record<Translation, string>>;
}> {
  const parsed = parseScriptureReference(reference);
  if (!parsed) {
    throw new Error(`Could not parse scripture reference: "${reference}"`);
  }

  const { bookId, chapter, startVerse, endChapter, endVerse } = parsed;
  const { translations, provider } = await getBibleSettings();
  const verses: Partial<Record<Translation, string>> = {};
  const errors: Partial<Record<Translation, string>> = {};

  for (const translation of translations) {
    try {
      verses[translation] = await fetchVerses(translation, bookId, chapter, startVerse, endVerse, provider, endChapter);
    } catch (error: any) {
      errors[translation] = error.message;
    }
    await new Promise(resolve => setTimeout(resolve, 300));
  }

  return { verses, errors };
}

/**
 * Backfill all existing devotionals with multi-translation scripture verses
 */
export async function backfillAllScriptures(): Promise<{
  total: number;
  success: number;
  failed: number;
  skipped: number;
}> {
  const devotionals = await prisma.devotional.findMany({
    select: { id: true, scripture: true },
    orderBy: { createdTime: 'desc' },
  });

  let success = 0;
  let failed = 0;
  let skipped = 0;

  for (const dev of devotionals) {
    const parsed = parseScriptureReference(dev.scripture);
    if (!parsed) {
      skipped++;
      continue;
    }

    try {
      await fetchAndCacheScripture(dev.id, dev.scripture);
      success++;
    } catch (error: any) {
      console.error(`Backfill failed for ${dev.id}: ${error.message}`);
      failed++;
    }

    // Delay between devotionals to avoid hammering the API
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return { total: devotionals.length, success, failed, skipped };
}
