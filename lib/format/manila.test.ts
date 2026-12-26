import { describe, expect, it } from 'vitest';
import {
  addDays,
  awaitingToday,
  daysBetween,
  fromManilaInput,
  manilaDayKey,
  manilaDayStart,
  manilaTimeInput,
  mondayOf,
  weekdayOf,
} from './manila';

describe('manilaDayKey', () => {
  it('rolls over to the next day at 16:00 UTC', () => {
    expect(manilaDayKey('2026-10-19T15:59:00Z')).toBe('2026-10-19');
    expect(manilaDayKey('2026-10-19T16:00:00Z')).toBe('2026-10-20');
  });

  it('places the 4:15 AM sync on the Manila day, not the UTC one', () => {
    // 4:15 AM Manila on Oct 20 is 20:15 UTC on Oct 19.
    expect(manilaDayKey('2026-10-19T20:15:00Z')).toBe('2026-10-20');
  });
});

describe('fromManilaInput', () => {
  it('stores a Manila wall-clock time as the right instant', () => {
    expect(fromManilaInput('2026-10-21', '04:00').toISOString()).toBe('2026-10-20T20:00:00.000Z');
  });

  it('round-trips with manilaDayKey and manilaTimeInput', () => {
    const d = fromManilaInput('2026-12-31', '23:45');
    expect(manilaDayKey(d)).toBe('2026-12-31');
    expect(manilaTimeInput(d)).toBe('23:45');
  });

  it('defaults to midnight', () => {
    expect(manilaDayStart('2026-10-20').toISOString()).toBe('2026-10-19T16:00:00.000Z');
  });
});

describe('day arithmetic', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('finds the weekday and the Monday of the week', () => {
    expect(weekdayOf('2026-10-20')).toBe(2); // Tuesday
    expect(mondayOf('2026-10-20')).toBe('2026-10-19');
    expect(mondayOf('2026-10-25')).toBe('2026-10-19'); // Sunday belongs to the week before
    expect(mondayOf('2026-10-19')).toBe('2026-10-19');
  });

  it('counts whole days between keys', () => {
    expect(daysBetween('2026-10-20', '2026-10-27')).toBe(7);
    expect(daysBetween('2026-10-20', '2026-10-13')).toBe(-7);
  });
});

describe('awaitingToday', () => {
  it('is false for a devotional dated today in Manila, even when UTC is a day behind', () => {
    expect(awaitingToday('2026-12-25T16:30:00Z', '2026-12-26')).toBe(false); // 12:30 AM on the 26th
    expect(awaitingToday('2026-12-26T12:00:00Z', '2026-12-26')).toBe(false);
  });

  it('is true once the newest devotional is from an earlier Manila day', () => {
    expect(awaitingToday('2026-12-25T12:00:00Z', '2026-12-26')).toBe(true);
    expect(awaitingToday('2026-12-25T15:59:59Z', '2026-12-26')).toBe(true); // 11:59 PM on the 25th
  });

  it('keeps showing a devotional dated ahead', () => {
    expect(awaitingToday('2026-12-27T12:00:00Z', '2026-12-26')).toBe(false);
  });
});
