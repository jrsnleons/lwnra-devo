import { describe, expect, it } from 'vitest';
import { FROZEN_DAYS, nextStreak, streakIsAlive } from './streak';

const none = new Set<string>();

describe('nextStreak', () => {
  it('extends on consecutive days and starts over after a gap', () => {
    expect(nextStreak({ last: '2026-12-01', count: 4 }, '2026-12-02', none)).toEqual({ last: '2026-12-02', count: 5 });
    expect(nextStreak({ last: '2026-12-01', count: 4 }, '2026-12-03', none)).toEqual({ last: '2026-12-03', count: 1 });
  });

  it('does nothing twice in one day, and starts at 1 for a new reader', () => {
    expect(nextStreak({ last: '2026-12-01', count: 4 }, '2026-12-01', none)).toEqual({ last: '2026-12-01', count: 4 });
    expect(nextStreak({ last: null, count: 0 }, '2026-12-01', none)).toEqual({ last: '2026-12-01', count: 1 });
  });

  it('carries a streak over frozen days without counting them', () => {
    const frozen = new Set(['2026-12-02', '2026-12-03']);
    expect(nextStreak({ last: '2026-12-01', count: 4 }, '2026-12-04', frozen)).toEqual({ last: '2026-12-04', count: 5 });
  });

  it('still breaks if a day outside the freeze was missed', () => {
    const frozen = new Set(['2026-12-02']);
    expect(nextStreak({ last: '2026-12-01', count: 4 }, '2026-12-04', frozen)).toEqual({ last: '2026-12-04', count: 1 });
  });

  it('never moves backwards if the clock is behind the last read', () => {
    expect(nextStreak({ last: '2026-12-05', count: 4 }, '2026-12-01', none).count).toBe(1);
  });
});

describe('streakIsAlive', () => {
  it('is alive today and yesterday, dead after a gap', () => {
    expect(streakIsAlive('2026-12-02', '2026-12-02', none)).toBe(true);
    expect(streakIsAlive('2026-12-01', '2026-12-02', none)).toBe(true);
    expect(streakIsAlive('2026-11-30', '2026-12-02', none)).toBe(false);
    expect(streakIsAlive(null, '2026-12-02', none)).toBe(false);
  });
});

describe('the Oct 28 – Nov 1 outage', () => {
  it('freezes exactly those five days', () => {
    expect([...FROZEN_DAYS]).toEqual(['2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01']);
  });

  it('keeps the streak of someone who last read on Oct 27', () => {
    expect(streakIsAlive('2026-10-27', '2026-11-02')).toBe(true);
    expect(nextStreak({ last: '2026-10-27', count: 12 }, '2026-11-02')).toEqual({ last: '2026-11-02', count: 13 });
  });

  it('keeps the streak of someone who read early on Oct 28 and again on Nov 1', () => {
    expect(nextStreak({ last: '2026-10-28', count: 12 }, '2026-11-01')).toEqual({ last: '2026-11-01', count: 13 });
  });

  it('does not rescue streaks that were already broken before the outage', () => {
    expect(streakIsAlive('2026-10-25', '2026-11-02')).toBe(false);
    expect(nextStreak({ last: '2026-10-25', count: 12 }, '2026-11-02').count).toBe(1);
  });

  it('breaks again if the reader misses a day after the outage', () => {
    expect(nextStreak({ last: '2026-10-27', count: 12 }, '2026-11-03').count).toBe(1);
  });
});
