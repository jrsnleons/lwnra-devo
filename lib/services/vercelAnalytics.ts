/**
 * Visitor numbers from Vercel Web Analytics, for the admin dashboard. Needs a
 * Vercel access token in VERCEL_ANALYTICS_TOKEN (read access to the team is
 * enough). Without one, the dashboard shows only its own reader counts.
 */

const API = 'https://api.vercel.com/v1/query/web-analytics/visits';
// The project and team this site is deployed under. Vercel sets
// VERCEL_PROJECT_ID on its own builds; the team can be overridden too.
const PROJECT_ID = process.env.VERCEL_PROJECT_ID || 'prj_sAcQuAGASMqvMA2TcwR9hNxMUYla';
const TEAM_ID = process.env.VERCEL_TEAM_ID || 'team_AYv3KBjAHSx4YuGfbeVCkKwq';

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

export const visitsConfigured = () => !!process.env.VERCEL_ANALYTICS_TOKEN;

async function aggregate(by: string, since: Date, until: Date, limit = 10): Promise<Record<string, unknown>[]> {
  const q = new URLSearchParams({
    projectId: PROJECT_ID,
    teamId: TEAM_ID,
    by,
    since: since.toISOString(),
    until: until.toISOString(),
    limit: String(limit),
  });
  const res = await fetch(`${API}/aggregate?${q}`, {
    headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN}` },
    signal: AbortSignal.timeout(8_000),
    // Visitor counts don't need to be fresher than a few minutes.
    next: { revalidate: 600 },
  });
  if (!res.ok) throw new Error(`Vercel analytics returned ${res.status}`);
  const body = await res.json();
  return Array.isArray(body?.data) ? body.data : [];
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

/** Pure shaping, kept apart so it can be tested without the network. */
export function toDays(rows: Record<string, unknown>[], dayKeys: string[]): VisitDay[] {
  const byDay = new Map(rows.map(r => [String(r.timestamp ?? '').slice(0, 10), r]));
  return dayKeys.map(day => {
    const r = byDay.get(day);
    return { day, visitors: num(r?.visitors), pageviews: num(r?.pageviews) };
  });
}

export function toTop(rows: Record<string, unknown>[], key: string, n = 4) {
  return rows
    .map(r => ({ name: String(r[key] ?? ''), visitors: num(r.visitors) }))
    .filter(r => r.name && r.name !== 'null' && r.name !== 'Others')
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, n);
}

/** The last `days` days (UTC days, as Vercel groups them). Null when not set up or unreachable. */
export async function getVisits(days: number, now = Date.now()): Promise<Visits | null> {
  if (!visitsConfigured() || days < 1) return null;
  const dayKeys = Array.from({ length: days }, (_, i) => new Date(now - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
  const since = new Date(`${dayKeys[0]}T00:00:00.000Z`);
  const until = new Date(`${dayKeys[dayKeys.length - 1]}T23:59:59.999Z`);
  try {
    const [daily, countries, devices] = await Promise.all([
      aggregate('day', since, until, 100),
      aggregate('country', since, until),
      aggregate('deviceType', since, until),
    ]);
    return { daily: toDays(daily, dayKeys), countries: toTop(countries, 'country'), devices: toTop(devices, 'deviceType', 3) };
  } catch (err) {
    console.error('vercel analytics', err);
    return null;
  }
}
