// Reading streaks are worked out from the list of days a reader opened a
// devotional ("YYYY-MM-DD" in their own time zone), so a lost or stale counter
// can always be rebuilt from the days themselves.

/** How many reading days to keep; a little over a year. */
export const MAX_DAYS = 400;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The reader's local calendar day for `d`. */
export const dayKey = (d: Date) => d.toLocaleDateString('sv');

/** `day` moved by `n` days. Done in UTC so daylight saving never skips or repeats a day. */
export function shiftDay(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Valid days only, de-duplicated, oldest first, trimmed to MAX_DAYS. */
export function normalizeDays(days: unknown): string[] {
  if (!Array.isArray(days)) return [];
  const valid = days.filter((d): d is string => typeof d === 'string' && DAY.test(d));
  return [...new Set(valid)].sort().slice(-MAX_DAYS);
}

export function mergeDays(...lists: unknown[]): string[] {
  return normalizeDays(lists.flatMap(l => (Array.isArray(l) ? l : [])));
}

/** Rebuilds the days behind the old counter: `count` days in a row ending on `last`. */
export function daysFromLegacy(last: string | null, count: number): string[] {
  if (!last || !DAY.test(last) || !(count > 0)) return [];
  const n = Math.min(Math.floor(count), MAX_DAYS);
  return Array.from({ length: n }, (_, i) => shiftDay(last, i - n + 1));
}

/** Days in a row up to today. A streak still counts if the last read was yesterday. */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(days);
  let day = set.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (set.has(day)) {
    count++;
    day = shiftDay(day, -1);
  }
  return count;
}
