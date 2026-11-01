// Reading-streak rules. Days are "YYYY-MM-DD" keys in the reader's own time zone.
// Pure: no React, no storage, no clock.

const DAY_MS = 86_400_000;

const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Every day key from `from` to `to`, inclusive. */
function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = toUtc(from); t <= toUtc(to); t += DAY_MS) out.push(fromUtc(t));
  return out;
}

/**
 * Days the site was down for readers, so missing them doesn't cost anyone a
 * streak. A frozen day neither adds to a streak nor breaks it. Add a range here
 * after any future outage.
 */
export const FROZEN_DAYS: ReadonlySet<string> = new Set([
  // Database over its compute quota: the site was paused or erroring from the
  // morning of Oct 28 until the afternoon of Nov 1 (Manila time).
  ...daysBetween('2026-10-28', '2026-11-01'),
]);

/** Whole days between two keys, `to` minus `from`. */
const gap = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

/**
 * True when every day strictly between `last` and `today` is frozen, so a
 * streak that was running on `last` is still running on `today`.
 */
function bridgeable(last: string, today: string, frozen: ReadonlySet<string>): boolean {
  const days = gap(last, today);
  if (days < 1) return false;
  if (days - 1 > frozen.size) return false;
  for (let t = toUtc(last) + DAY_MS; t < toUtc(today); t += DAY_MS) {
    if (!frozen.has(fromUtc(t))) return false;
  }
  return true;
}

/** The streak after reading on `today`. */
export function nextStreak(
  state: { last: string | null; count: number },
  today: string,
  frozen: ReadonlySet<string> = FROZEN_DAYS,
): { last: string; count: number } {
  const { last, count } = state;
  if (last === today) return { last, count: Math.max(count, 1) };
  if (last && bridgeable(last, today, frozen)) return { last: today, count: count + 1 };
  return { last: today, count: 1 };
}

/** Whether a streak last extended on `last` is still running on `today`. */
export function streakIsAlive(last: string | null, today: string, frozen: ReadonlySet<string> = FROZEN_DAYS): boolean {
  if (!last) return false;
  return last === today || bridgeable(last, today, frozen);
}
