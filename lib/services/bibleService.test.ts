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

  it('reads the reference when the post has no "Read" line (format since Dec 15, 2026)', () => {
    const [dev] = parseDevotionalFeed([
      {
        id: '2',
        created_time: '2026-12-17T12:00:00Z',
        message:
          'DAILY DEVOTIONAL\nIsaiah 9:1-7\nDecember 18, 2026\n\nIsaiah 9:1-7 ESV\n1 But there will be no gloom for her who was in anguish.\n\nREFLECT & APPLY\nWhat changes does Isaiah describe?\n\nLIGHT FOR GALILEE\nReflections in Grace\nBody.\n\nPrayer.\nAmen.',
      } as any,
    ]);
    expect(dev.scripture).toBe('Isaiah 9:1-7');
    expect(dev.title).toBe('LIGHT FOR GALILEE');
  });

  it('accepts a translation-tagged line and "Read:" with a colon', () => {
    const [a] = parseDevotionalFeed([
      { id: '3', created_time: '2026-12-17T12:00:00Z', message: 'DAILY DEVOTIONAL\nDecember 18, 2026\n\n1 John 4:9-16 ESV\n9 In this...' } as any,
    ]);
    expect(a.scripture).toBe('1 John 4:9-16');
    const [b] = parseDevotionalFeed([
      { id: '4', created_time: '2026-12-17T12:00:00Z', message: 'Daily Devotional\nRead: Luke 1:26-38\n' } as any,
    ]);
    expect(b.scripture).toBe('Luke 1:26-38');
  });

  it('ignores references quoted after REFLECT & APPLY', () => {
    const [dev] = parseDevotionalFeed([
      { id: '5', created_time: '2026-12-17T12:00:00Z', message: 'DAILY DEVOTIONAL\nDecember 18, 2026\n\nREFLECT & APPLY\nJohn 3:16\n' } as any,
    ]);
    expect(dev.scripture).toBe('Scripture Reading');
  });
});

describe('half-verse references ("5a")', () => {
  it('parses a trailing a/b as the whole verse', () => {
    expect(parseScriptureReference('Micah 5:1-5a')).toMatchObject({ bookId: 33, chapter: 5, startVerse: 1, endVerse: 5 });
    expect(parseScriptureReference('Luke 2:22b-35')).toMatchObject({ startVerse: 22, endVerse: 35 });
  });

  it('picks the reference out of the Dec 21, 2026 post', () => {
    const [dev] = parseDevotionalFeed([
      {
        id: '6',
        created_time: '2026-12-20T04:00:00Z',
        message:
          'DAILY DEVOTIONAL\n\nMicah 5:1-5a\n\nDecember 21, 2026\n\nMicah 5:1-5a ESV\n\n1 Now muster your troops\n\nREFLECT & APPLY\n\nWhat contrast do you see?\n\nTHE GOD OF SMALL PLACES\n\nReflections in Grace\n\nBody.\n\nPrayer.\n\nAmen.',
      } as any,
    ]);
    expect(dev.scripture).toBe('Micah 5:1-5a');
  });

  it('does not swallow a following word', () => {
    const [dev] = parseDevotionalFeed([
      { id: '7', created_time: '2026-12-17T12:00:00Z', message: 'Daily Devotional\nRead John 3:16 and rest\n' } as any,
    ]);
    expect(dev.scripture).toBe('John 3:16');
  });
});
