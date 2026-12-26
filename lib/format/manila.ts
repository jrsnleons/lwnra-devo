// Calendar math in Manila time. The ministry publishes on the Philippine clock,
// and the Philippines is UTC+8 all year (no daylight saving), so a fixed offset
// is exact. Day keys are "YYYY-MM-DD" strings for a Manila calendar day; they
// sort and compare as plain strings. Pure: no React, no DOM, no implicit clock.

const OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, '0');

/** Shift an instant so its UTC fields read as Manila wall-clock fields. */
function asManilaWallClock(date: Date | string | number): Date {
  return new Date(new Date(date).getTime() + OFFSET_MS);
}

/** "2026-10-20": the Manila calendar day an instant falls on. */
export function manilaDayKey(date: Date | string | number): string {
  const m = asManilaWallClock(date);
  return `${m.getUTCFullYear()}-${pad(m.getUTCMonth() + 1)}-${pad(m.getUTCDate())}`;
}

/** "04:15": the Manila wall-clock time of an instant, for <input type="time">. */
export function manilaTimeInput(date: Date | string | number): string {
  const m = asManilaWallClock(date);
  return `${pad(m.getUTCHours())}:${pad(m.getUTCMinutes())}`;
}

/**
 * The instant for a Manila date ("YYYY-MM-DD") and time ("HH:mm").
 * This is the inverse of manilaDayKey + manilaTimeInput, and is what form
 * inputs must go through so a time typed in Manila is stored as Manila time.
 */
export function fromManilaInput(dayKey: string, time = '00:00'): Date {
  const [y, mo, d] = dayKey.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h || 0, mi || 0) - OFFSET_MS);
}

/** UTC instant of 00:00 Manila on that day. */
export function manilaDayStart(dayKey: string): Date {
  return fromManilaInput(dayKey, '00:00');
}

/** The day key `days` after (or before, when negative) the given one. */
export function addDays(dayKey: string, days: number): string {
  return manilaDayKey(manilaDayStart(dayKey).getTime() + days * DAY_MS);
}

/** 0 = Sunday … 6 = Saturday, for a Manila day key. */
export function weekdayOf(dayKey: string): number {
  const [y, mo, d] = dayKey.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

/** The Monday that starts the week containing the given day. */
export function mondayOf(dayKey: string): string {
  const wd = weekdayOf(dayKey);
  return addDays(dayKey, wd === 0 ? -6 : 1 - wd);
}

/** Whole days from `fromKey` to `toKey` (negative when `toKey` is earlier). */
export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((manilaDayStart(toKey).getTime() - manilaDayStart(fromKey).getTime()) / DAY_MS);
}

/**
 * True when `latest` (the newest devotional's date) falls on an earlier Manila
 * day than `today`, so today's devotional hasn't been posted yet.
 */
export function awaitingToday(latest: Date | string | number, today: string): boolean {
  return manilaDayKey(latest) < today;
}

/** Today's Manila day key. */
export function manilaToday(): string {
  return manilaDayKey(Date.now());
}
