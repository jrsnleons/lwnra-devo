import { describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => ({ prisma: {} }));
vi.mock('./translationSettings', () => ({ getBibleSettings: vi.fn() }));

import { parseScriptureReference } from './bibleService';
import { parseDevotionalFeed } from '../parsers/devotional';

describe('parseScriptureReference', () => {
  it('parses single-chapter references', () => {
    expect(parseScriptureReference('1 John 4:9-16')).toMatchObject({ bookId: 62, chapter: 4, startVerse: 9, endChapter: 4, endVerse: 16 });
    expect(parseScriptureReference('Romans 8:28')).toMatchObject({ chapter: 8, startVerse: 28, endChapter: 8, endVerse: 28 });
    expect(parseScriptureReference('John 3')).toMatchObject({ startVerse: 1, endVerse: 999 });
  });

  it.each(['Acts 7:54 to 8:3', 'Acts 7:54-8:3', 'Acts 7:54 – 8:3', 'Acts 7:54—8:3', 'Acts 7:54 through 8:3', 'Acts 7:54 To 8:3'])(
    'parses cross-chapter range %s',
    ref => {
      expect(parseScriptureReference(ref)).toEqual({ bookId: 44, chapter: 7, startVerse: 54, endChapter: 8, endVerse: 3 });
    }
  );

  it('parses "to" for same-chapter ranges and rejects backwards chapters', () => {
    expect(parseScriptureReference('Psalm 23:1 to 6')).toMatchObject({ endChapter: 23, endVerse: 6 });
    expect(parseScriptureReference('Acts 8:3 to 7:54')).toBeNull();
  });
});

describe('scraper scripture extraction', () => {
  it('keeps the full cross-chapter reference', () => {
    const [dev] = parseDevotionalFeed([
      { id: '1', created_time: '2026-11-02T00:00:00Z', message: 'Daily Devotional\nNovember 2, 2026\nRead Acts 7:54 to 8:3\n' } as any,
    ]);
    expect(dev.scripture).toBe('Acts 7:54 to 8:3');
  });
});
