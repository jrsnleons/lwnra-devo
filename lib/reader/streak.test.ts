import { describe, expect, it } from 'vitest';
import { currentStreak, daysFromLegacy, MAX_DAYS, mergeDays, normalizeDays, shiftDay } from './streak';

describe('shiftDay', () => {
  it('crosses month, year and leap-day boundaries', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('normalizeDays', () => {
  it('drops junk, de-duplicates and sorts', () => {
    expect(normalizeDays(['2026-10-30', 'x', 5, '2026-10-29', '2026-10-30'])).toEqual(['2026-10-29', '2026-10-30']);
    expect(normalizeDays('nope')).toEqual([]);
  });

  it('keeps only the most recent days', () => {
    const many = Array.from({ length: MAX_DAYS + 10 }, (_, i) => shiftDay('2025-01-01', i));
    const kept = normalizeDays(many);
    expect(kept).toHaveLength(MAX_DAYS);
    expect(kept.at(-1)).toBe(many.at(-1));
  });
});

describe('mergeDays', () => {
  it('unions a local copy with its backup', () => {
    expect(mergeDays(['2026-10-30'], ['2026-10-29', '2026-10-30'], undefined)).toEqual(['2026-10-29', '2026-10-30']);
  });
});

describe('daysFromLegacy', () => {
  it('rebuilds the run behind the old counter', () => {
    expect(daysFromLegacy('2026-11-01', 3)).toEqual(['2026-10-30', '2026-10-31', '2026-11-01']);
  });

  it('ignores missing or broken values', () => {
    expect(daysFromLegacy(null, 3)).toEqual([]);
    expect(daysFromLegacy('2026-11-01', 0)).toEqual([]);
    expect(daysFromLegacy('garbage', 4)).toEqual([]);
  });
});

describe('currentStreak', () => {
  const days = ['2026-10-25', '2026-10-29', '2026-10-30', '2026-10-31'];

  it('counts back from today', () => {
    expect(currentStreak([...days, '2026-11-01'], '2026-11-01')).toBe(4);
  });

  it('still counts when the last read was yesterday', () => {
    expect(currentStreak(days, '2026-11-01')).toBe(3);
  });

  it('is zero once a whole day is missed', () => {
    expect(currentStreak(days, '2026-11-02')).toBe(0);
    expect(currentStreak([], '2026-11-01')).toBe(0);
  });
});
