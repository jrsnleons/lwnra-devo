import { prisma } from '@/lib/db';
import { addDays, manilaDayKey, manilaDayStart, mondayOf } from '@/lib/format/manila';
import { getDailyStats, type DayCount } from '@/lib/services/siteStats';

export const SYNC_WEEKS = 26;
export const READER_DAYS = 30;

export type SyncDayState = 'new' | 'quiet' | 'failed' | 'none' | 'future';

export interface SyncDay {
  day: string;
  state: SyncDayState;
  runs: number;
  failed: number;
  posts: number;
}

export interface Insights {
  todayKey: string;
  /** Monday-first weeks, oldest first, 7 days each. */
  syncWeeks: SyncDay[][];
  syncTotals: { daysRan: number; daysFailed: number; posts: number };
  daily: DayCount[];
}

/** One sync day's colour: any success wins over a failure, since a retry fixed it. */
export function syncState(runs: { status: string; postsSynced: number }[]): Omit<SyncDay, 'day'> {
  const ok = runs.filter(r => r.status === 'SUCCESS');
  const failed = runs.length - ok.length;
  const posts = ok.reduce((n, r) => n + r.postsSynced, 0);
  const state: SyncDayState = runs.length === 0 ? 'none' : ok.length === 0 ? 'failed' : posts > 0 ? 'new' : 'quiet';
  return { state, runs: runs.length, failed, posts };
}

export async function getInsights(now = new Date()): Promise<Insights> {
  const todayKey = manilaDayKey(now);
  const first = addDays(mondayOf(todayKey), -7 * (SYNC_WEEKS - 1));

  const [logs, daily] = await Promise.all([
    prisma.cronLog.findMany({
      where: { triggeredAt: { gte: manilaDayStart(first) } },
      select: { triggeredAt: true, status: true, postsSynced: true },
    }),
    getDailyStats(READER_DAYS, now),
  ]);

  const byDay = new Map<string, { status: string; postsSynced: number }[]>();
  for (const l of logs) {
    const k = manilaDayKey(l.triggeredAt);
    byDay.set(k, [...(byDay.get(k) ?? []), l]);
  }

  const syncWeeks: SyncDay[][] = [];
  const totals = { daysRan: 0, daysFailed: 0, posts: 0 };
  for (let w = 0; w < SYNC_WEEKS; w++) {
    const week: SyncDay[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(first, w * 7 + d);
      if (day > todayKey) {
        week.push({ day, state: 'future', runs: 0, failed: 0, posts: 0 });
        continue;
      }
      const s = syncState(byDay.get(day) ?? []);
      if (s.runs > 0) totals.daysRan++;
      if (s.state === 'failed') totals.daysFailed++;
      totals.posts += s.posts;
      week.push({ day, ...s });
    }
    syncWeeks.push(week);
  }

  return { todayKey, syncWeeks, syncTotals: totals, daily };
}
