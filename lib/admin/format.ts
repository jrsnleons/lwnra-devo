import { APP_LOCALE, APP_TIMEZONE } from '@/lib/format/date';
import { manilaDayStart } from '@/lib/format/manila';

// Admin display strings, all in Manila time.

/** "4:15 AM" */
export function timeLabel(date: Date | string): string {
  return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: APP_TIMEZONE });
}

/** "Tuesday, October 20" for a day key. */
export function longDayLabel(dayKey: string): string {
  return manilaDayStart(dayKey).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: APP_TIMEZONE });
}

/** "Tue" for a day key. */
export function shortWeekday(dayKey: string): string {
  return manilaDayStart(dayKey).toLocaleDateString('en-US', { weekday: 'short', timeZone: APP_TIMEZONE });
}

/** "Wednesday" for a day key. */
export function weekdayName(dayKey: string): string {
  return manilaDayStart(dayKey).toLocaleDateString('en-US', { weekday: 'long', timeZone: APP_TIMEZONE });
}

/** "Oct 20" for a day key. */
export function monthDay(dayKey: string): string {
  return manilaDayStart(dayKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIMEZONE });
}

/** "Oct 20, 2026" for any instant. */
export function shortDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: APP_TIMEZONE });
}

/** "Mon, Oct 19, 4:15 AM" for any instant. */
export function stamp(date: Date | string): string {
  return new Date(date).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: APP_TIMEZONE,
  });
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString(APP_LOCALE)} ${n === 1 ? one : many}`;
}
