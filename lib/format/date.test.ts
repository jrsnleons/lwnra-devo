import { describe, it, expect } from 'vitest';
import {
  APP_TIMEZONE,
  formatLongDate,
  formatMonthYear,
  formatScheduleStamp,
  formatShortDate,
  formatCountdown,
} from './date';

// A fixed instant: 2026-06-30T02:00:00Z = 2026-06-30 10:00 in Manila (UTC+8).
const FIXED = '2026-06-30T02:00:00.000Z';

describe('timezone constant', () => {
  it('uses Manila time', () => {
    expect(APP_TIMEZONE).toBe('Asia/Manila');
  });
});

describe('formatLongDate', () => {
  it('renders weekday, month, day and year', () => {
    const out = formatLongDate(FIXED);
    expect(out).toContain('2026');
    expect(out).toContain('June');
    expect(out).toContain('30');
    expect(out).toContain('Tuesday');
  });
});

describe('formatMonthYear', () => {
  it('renders month and year only', () => {
    expect(formatMonthYear(FIXED)).toBe('June 2026');
  });
});

describe('formatShortDate', () => {
  it('renders short month, day, year', () => {
    const out = formatShortDate(FIXED);
    expect(out).toContain('Jun');
    expect(out).toContain('30');
    expect(out).toContain('2026');
  });
});

describe('formatScheduleStamp', () => {
  it('joins a date and time with a middot', () => {
    const out = formatScheduleStamp(FIXED);
    expect(out).toContain(' · ');
    expect(out).toContain('Jun');
    // 02:00 UTC → 10:00 Manila
    expect(out).toMatch(/10:00/);
  });
});

describe('formatCountdown', () => {
  const now = new Date('2026-06-30T00:00:00.000Z').getTime();

  it('formats days and hours when more than a day away', () => {
    const target = new Date('2026-07-02T03:00:00.000Z').toISOString();
    expect(formatCountdown(target, now)).toBe('in 2d 3h');
  });

  it('formats hours and minutes when less than a day away', () => {
    const target = new Date('2026-06-30T05:12:00.000Z').toISOString();
    expect(formatCountdown(target, now)).toBe('in 5h 12m');
  });

  it('formats minutes only when less than an hour away', () => {
    const target = new Date('2026-06-30T00:08:00.000Z').toISOString();
    expect(formatCountdown(target, now)).toBe('in 8m');
  });

  it('is deterministic given an explicit now', () => {
    const target = new Date('2026-06-30T01:00:00.000Z').toISOString();
    expect(formatCountdown(target, now)).toBe('in 1h 0m');
  });
});
