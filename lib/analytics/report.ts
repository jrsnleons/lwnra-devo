import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { manilaDay } from './shared';

/**
 * Reports over AnalyticsEvent for the admin. "Visitors" = distinct daily visitor
 * ids, so one person reading on two days counts twice (the ids reset daily by design).
 */

export interface VisitDay {
  day: string;
  visitors: number;
  pageviews: number;
}

export interface Visits {
  daily: VisitDay[];
  countries: { name: string; visitors: number }[];
  devices: { name: string; visitors: number }[];
}

export interface Breakdown {
  name: string;
  visitors: number;
}

export interface VitalSummary {
  name: string;
  p75: number;
  samples: number;
  rating: 'good' | 'needs-improvement' | 'poor';
}

export interface TopDevotional {
  id: string;
  title: string;
  readers: number;
  finished: number;
  listeners: number;
}

export interface Analytics {
  days: number;
  daily: VisitDay[];
  visitors: number;
  pageviews: number;
  returningShare: number; // 0–1
  installedShare: number; // 0–1, opened from the Home Screen
  devices: Breakdown[];
  browsers: Breakdown[];
  systems: Breakdown[];
  sources: Breakdown[];
  countries: Breakdown[];
  engagement: {
    readers: number; // visitors who opened a devotional
    finished: number; // visitors who scrolled to its end
    medianReadSeconds: number | null;
    listeners: number;
    listenedThrough: number;
    shares: number;
    saves: number;
    reminders: number;
  };
  topDevotionals: TopDevotional[];
  vitals: VitalSummary[];
  errors: { detail: string; count: number; last: Date }[];
}

const DAY_MS = 86_400_000;
const n = (v: unknown) => Number(v ?? 0);

/** The last `days` Manila days, oldest first. */
export function dayKeys(days: number, now = Date.now()): string[] {
  return Array.from({ length: days }, (_, i) => manilaDay(now - (days - 1 - i) * DAY_MS));
}

// Google's thresholds for "good" and "poor" at the 75th percentile (CLS is stored ×1000).
const VITAL_LIMITS: Record<string, [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [100, 250],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};

export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

export function rateVital(name: string, p75: number): VitalSummary['rating'] {
  const [good, poor] = VITAL_LIMITS[name] ?? [Infinity, Infinity];
  return p75 <= good ? 'good' : p75 <= poor ? 'needs-improvement' : 'poor';
}

const DIMENSIONS = { country: 'country', device: 'device', browser: 'browser', os: 'os', referrer: 'referrer' } as const;

async function breakdown(col: keyof typeof DIMENSIONS, since: string, limit: number): Promise<Breakdown[]> {
  const column = Prisma.raw(`\`${DIMENSIONS[col]}\``);
  const rows = await prisma.$queryRaw<{ name: string | null; visitors: unknown }[]>`
    SELECT ${column} AS name, COUNT(DISTINCT visitor) AS visitors
    FROM AnalyticsEvent WHERE day >= ${since} AND type = 'page_view'
    GROUP BY ${column} ORDER BY visitors DESC LIMIT ${limit}`;
  return rows.map(r => ({ name: r.name ?? (col === 'referrer' ? 'Direct' : 'Unknown'), visitors: n(r.visitors) }));
}

async function daily(keys: string[]): Promise<VisitDay[]> {
  const rows = await prisma.$queryRaw<{ day: string; visitors: unknown; pageviews: unknown }[]>`
    SELECT day, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS pageviews
    FROM AnalyticsEvent WHERE day >= ${keys[0]} AND type = 'page_view' GROUP BY day`;
  const byDay = new Map(rows.map(r => [r.day, r]));
  return keys.map(day => ({ day, visitors: n(byDay.get(day)?.visitors), pageviews: n(byDay.get(day)?.pageviews) }));
}

/** Visitors per day plus top countries and devices: the Today page's panel. */
export async function getVisits(days: number, now = Date.now()): Promise<Visits | null> {
  try {
    const keys = dayKeys(days, now);
    const [d, countries, devices] = await Promise.all([
      daily(keys),
      breakdown('country', keys[0], 4),
      breakdown('device', keys[0], 3),
    ]);
    return { daily: d, countries: countries.filter(c => c.name !== 'Unknown'), devices };
  } catch (err) {
    console.error('analytics visits', err);
    return null;
  }
}

/** Everything for the Analytics page, over the last `days` Manila days. */
export async function getAnalytics(days: number, now = Date.now()): Promise<Analytics> {
  const keys = dayKeys(days, now);
  const since = keys[0];

  const [d, totals, devices, browsers, systems, sources, countries, kinds, reads, top, vitalRows, errors] = await Promise.all([
    daily(keys),
    prisma.$queryRaw<{ visitors: unknown; pageviews: unknown; returningVisitors: unknown; installed: unknown; readers: unknown }[]>`
      SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS pageviews,
             COUNT(DISTINCT CASE WHEN devotionalId IS NOT NULL THEN visitor END) AS readers,
             COUNT(DISTINCT CASE WHEN \`returning\` THEN visitor END) AS returningVisitors,
             COUNT(DISTINCT CASE WHEN standalone THEN visitor END) AS installed
      FROM AnalyticsEvent WHERE day >= ${since} AND type = 'page_view'`,
    breakdown('device', since, 3),
    breakdown('browser', since, 6),
    breakdown('os', since, 5),
    breakdown('referrer', since, 6),
    breakdown('country', since, 6),
    prisma.$queryRaw<{ type: string; events: unknown; visitors: unknown }[]>`
      SELECT type, COUNT(*) AS events, COUNT(DISTINCT visitor) AS visitors
      FROM AnalyticsEvent WHERE day >= ${since} GROUP BY type`,
    prisma.analyticsEvent.findMany({
      where: { day: { gte: since }, type: 'read_complete', value: { not: null } },
      select: { value: true },
      take: 20_000,
    }),
    prisma.$queryRaw<{ id: string; readers: unknown; finished: unknown; listeners: unknown }[]>`
      SELECT devotionalId AS id,
             COUNT(DISTINCT CASE WHEN type = 'page_view' THEN visitor END) AS readers,
             COUNT(DISTINCT CASE WHEN type = 'read_complete' THEN visitor END) AS finished,
             COUNT(DISTINCT CASE WHEN type = 'audio_start' THEN visitor END) AS listeners
      FROM AnalyticsEvent WHERE day >= ${since} AND devotionalId IS NOT NULL
      GROUP BY devotionalId ORDER BY readers DESC LIMIT 8`,
    prisma.analyticsEvent.findMany({
      where: { day: { gte: since }, type: 'vital' },
      select: { name: true, value: true },
      take: 50_000,
      orderBy: { id: 'desc' },
    }),
    prisma.$queryRaw<{ detail: string | null; count: unknown; last: Date }[]>`
      SELECT detail, COUNT(*) AS count, MAX(createdAt) AS last
      FROM AnalyticsEvent WHERE day >= ${since} AND type = 'error'
      GROUP BY detail ORDER BY count DESC LIMIT 10`,
  ]);

  const kind = (t: string) => kinds.find(k => k.type === t);
  const titles = new Map(
    (await prisma.devotional.findMany({ where: { id: { in: top.map(t => t.id) } }, select: { id: true, title: true } })).map(x => [
      x.id,
      x.title,
    ]),
  );

  const vitalsByName = new Map<string, number[]>();
  for (const v of vitalRows) {
    if (v.name && v.value != null) vitalsByName.set(v.name, [...(vitalsByName.get(v.name) ?? []), v.value]);
  }

  const t = totals[0];
  const visitors = n(t?.visitors);
  return {
    days,
    daily: d,
    visitors,
    pageviews: n(t?.pageviews),
    returningShare: visitors ? n(t?.returningVisitors) / visitors : 0,
    installedShare: visitors ? n(t?.installed) / visitors : 0,
    devices,
    browsers,
    systems,
    sources,
    countries: countries.filter(c => c.name !== 'Unknown'),
    engagement: {
      readers: n(t?.readers),
      finished: n(kind('read_complete')?.visitors),
      medianReadSeconds: reads.length ? percentile(reads.map(r => r.value!), 0.5) : null,
      listeners: n(kind('audio_start')?.visitors),
      listenedThrough: n(kind('audio_complete')?.visitors),
      shares: n(kind('share')?.events),
      saves: n(kind('save')?.events),
      reminders: n(kind('reminder_on')?.events),
    },
    topDevotionals: top.map(r => ({
      id: r.id,
      title: titles.get(r.id) ?? 'Removed devotional',
      readers: n(r.readers),
      finished: n(r.finished),
      listeners: n(r.listeners),
    })),
    vitals: ['LCP', 'INP', 'CLS', 'FCP', 'TTFB']
      .filter(name => vitalsByName.has(name))
      .map(name => {
        const values = vitalsByName.get(name)!;
        const p75 = percentile(values, 0.75);
        return { name, p75, samples: values.length, rating: rateVital(name, p75) };
      }),
    errors: errors.map(e => ({ detail: e.detail ?? '(no message)', count: n(e.count), last: new Date(e.last) })),
  };
}
