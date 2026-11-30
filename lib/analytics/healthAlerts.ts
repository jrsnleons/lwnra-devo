import { prisma } from '@/lib/db';
import { DISCORD_AMBER, DISCORD_RED, sendDiscordAlert } from '@/lib/services/discord';

/**
 * Once a day (from the 4:15 AM sync), compare the last 24 hours of analytics
 * with the 7 days before and tell Discord when something looks wrong:
 *  - no page views at all: the site or the tracking is broken
 *  - script errors well above normal: a bad deploy or a browser update broke something
 * Uses the same Discord webhook as the sync and uptime alerts.
 */

const DAY_MS = 86_400_000;

export interface HealthNumbers {
  pageViewsToday: number;
  /** Average page views per day over the 7 days before. */
  pageViewsBaseline: number;
  errorsToday: number;
  /** Average errors per day over the 7 days before. */
  errorsBaseline: number;
  topErrors: { detail: string; count: number }[];
}

export interface HealthAlert {
  title: string;
  description: string;
  color: number;
}

/** What to say, if anything. Pure, so it can be tested without a database. */
export function healthAlerts(n: HealthNumbers): HealthAlert[] {
  const alerts: HealthAlert[] = [];
  // Only meaningful once there's a normal day to compare with.
  if (n.pageViewsToday === 0 && n.pageViewsBaseline >= 5) {
    alerts.push({
      title: '🔴 No visits recorded in the last 24 hours',
      description: `Usually about ${Math.round(n.pageViewsBaseline)} page views a day. The site or its visit tracking may be broken: open the site, then check Admin → Analytics.`,
      color: DISCORD_RED,
    });
  }
  // A spike: at least 10 errors and at least 3× the usual (or any 10+ when there were none).
  const spike = n.errorsToday >= 10 && n.errorsToday >= 3 * Math.max(1, n.errorsBaseline);
  if (spike) {
    const top = n.topErrors.map(e => `• ${e.count}× ${e.detail.slice(0, 180)}`).join('\n');
    alerts.push({
      title: '🟠 Readers are hitting more errors than usual',
      description: `${n.errorsToday} script errors in the last 24 hours (usually about ${Math.round(n.errorsBaseline)} a day).\n\n${top}\n\nDetails: Admin → Analytics → Errors readers hit.`,
      color: DISCORD_AMBER,
    });
  }
  return alerts;
}

export async function readHealthNumbers(now = Date.now()): Promise<HealthNumbers> {
  const dayAgo = new Date(now - DAY_MS);
  const weekBefore = new Date(now - 8 * DAY_MS);
  const count = (type: string, gte: Date, lt: Date) =>
    prisma.analyticsEvent.count({ where: { type, createdAt: { gte, lt } } });
  const [pvToday, pvWeek, errToday, errWeek, top] = await Promise.all([
    count('page_view', dayAgo, new Date(now)),
    count('page_view', weekBefore, dayAgo),
    count('error', dayAgo, new Date(now)),
    count('error', weekBefore, dayAgo),
    prisma.analyticsEvent.groupBy({
      by: ['detail'],
      where: { type: 'error', createdAt: { gte: dayAgo } },
      _count: { _all: true },
      orderBy: { _count: { detail: 'desc' } },
      take: 3,
    }),
  ]);
  return {
    pageViewsToday: pvToday,
    pageViewsBaseline: pvWeek / 7,
    errorsToday: errToday,
    errorsBaseline: errWeek / 7,
    topErrors: top.map(t => ({ detail: t.detail ?? '(no message)', count: t._count._all })),
  };
}

/** Check and alert. Never throws: monitoring must not break the sync. */
export async function runHealthAlerts(now = Date.now()): Promise<HealthAlert[]> {
  try {
    const alerts = healthAlerts(await readHealthNumbers(now));
    for (const a of alerts) await sendDiscordAlert(a);
    return alerts;
  } catch (err) {
    console.error('health alerts', err);
    return [];
  }
}
