// Shared date/number formatting for the app. Every user-facing date is rendered
// in Manila time (the ministry's locale) — centralising the timezone here keeps
// formatting consistent across the reader and the admin dashboard. Pure: no
// React, no DOM. NOTE: relative/countdown helpers take an explicit `now` so they
// stay deterministic and testable (never read the clock implicitly).

export const APP_TIMEZONE = 'Asia/Manila';
export const APP_LOCALE = 'en-PH';

/** "Monday, June 30, 2026" — the reader's full devotional date. */
export function formatLongDate(date: Date | string): string {
  return new Date(date).toLocaleDateString(APP_LOCALE, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: APP_TIMEZONE,
  });
}

/** "June 2026" — the grouping key used by the devotional archive. */
export function formatMonthYear(date: Date | string): string {
  return new Date(date).toLocaleDateString(APP_LOCALE, {
    month: 'long',
    year: 'numeric',
    timeZone: APP_TIMEZONE,
  });
}

/** "Mon 30, 2026 · 6:00 AM" — admin scheduled-queue timestamp. */
export function formatScheduleStamp(date: Date | string): string {
  const d = new Date(date);
  const datePart = d.toLocaleDateString(APP_LOCALE, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: APP_TIMEZONE,
  });
  const timePart = d.toLocaleTimeString(APP_LOCALE, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: APP_TIMEZONE,
  });
  return `${datePart} · ${timePart}`;
}

/** "Mon 30, 2026" — short calendar date. */
export function formatShortDate(date: Date | string): string {
  return new Date(date).toLocaleDateString(APP_LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: APP_TIMEZONE,
  });
}

/**
 * Human countdown to a future ISO time, e.g. "in 2d 3h" / "in 5h 12m" / "in 8m".
 * `now` is passed in (epoch ms) so the result is deterministic and testable.
 */
export function formatCountdown(target: Date | string, now: number): string {
  const diffMs = new Date(target).getTime() - now;
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  if (days > 0) return `in ${days}d ${hours}h`;
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  if (hours > 0) return `in ${hours}h ${mins}m`;
  return `in ${mins}m`;
}
