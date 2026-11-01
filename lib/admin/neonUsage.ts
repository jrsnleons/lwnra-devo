/**
 * How close the database is to Neon's monthly compute allowance. Compute is
 * billed in CU-seconds while the database is awake; the free plan includes
 * 100 CU-hours a month and blocks every query once that is used up.
 */

export const FREE_LIMIT_CU_HOURS = 100;

export type UsageLevel = 'ok' | 'watch' | 'warn' | 'critical';

export interface NeonUsage {
  usedHours: number;
  limitHours: number;
  /** Share of the allowance used so far, 0–100+. */
  percent: number;
  /** Where the month ends up at the current pace, as a share of the allowance. Null in the first days. */
  projectedPercent: number | null;
  level: UsageLevel;
  periodStart: string;
  periodEnd: string;
  daysLeft: number;
}

const DAY_MS = 86_400_000;
/** Pace is too noisy to trust before this many days of the period have passed. */
const MIN_DAYS_FOR_PROJECTION = 2;

export function assessNeonUsage(input: {
  computeSeconds: number;
  periodStart: string;
  periodEnd: string;
  limitHours?: number;
  now?: number;
}): NeonUsage {
  const limitHours = input.limitHours ?? FREE_LIMIT_CU_HOURS;
  const now = input.now ?? Date.now();
  const start = Date.parse(input.periodStart);
  const end = Date.parse(input.periodEnd);

  const usedHours = input.computeSeconds / 3600;
  const percent = (usedHours / limitHours) * 100;

  const elapsedDays = (now - start) / DAY_MS;
  const periodDays = (end - start) / DAY_MS;
  const projectedPercent = elapsedDays >= MIN_DAYS_FOR_PROJECTION ? (percent / elapsedDays) * periodDays : null;

  let level: UsageLevel = 'ok';
  if (percent >= 90) level = 'critical';
  else if (percent >= 70 || (projectedPercent !== null && projectedPercent >= 110)) level = 'warn';
  else if (projectedPercent !== null && projectedPercent >= 90) level = 'watch';

  return {
    usedHours: round1(usedHours),
    limitHours,
    percent: round1(percent),
    projectedPercent: projectedPercent === null ? null : Math.round(projectedPercent),
    level,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    daysLeft: Math.max(0, Math.ceil((end - now) / DAY_MS)),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The Discord message for a level that needs attention; null when all is well. */
export function neonAlertMessage(u: NeonUsage): { title: string; description: string; critical: boolean } | null {
  if (u.level === 'ok' || u.level === 'watch') return null;
  const critical = u.level === 'critical';
  const pace = u.projectedPercent !== null ? ` At this pace the month ends at ${u.projectedPercent}%.` : '';
  return {
    critical,
    title: critical ? 'Database is almost out of compute hours' : 'Database compute usage is running high',
    description:
      `Neon has used ${u.usedHours} of ${u.limitHours} CU-hours (${u.percent}%) this month, with ${u.daysLeft} day${u.daysLeft === 1 ? '' : 's'} to go.${pace} ` +
      'At 100% Neon blocks every query and the site goes down until the allowance resets or the plan is upgraded.',
  };
}
