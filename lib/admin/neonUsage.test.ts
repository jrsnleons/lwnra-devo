import { describe, expect, it } from 'vitest';
import { assessNeonUsage, neonAlertMessage } from './neonUsage';

const start = '2026-11-01T00:00:00Z';
const end = '2026-12-01T00:00:00Z';
const at = (day: number) => Date.parse(start) + day * 86_400_000;
const hours = (h: number) => h * 3600;

describe('assessNeonUsage', () => {
  it('is fine well under the allowance and on pace', () => {
    const u = assessNeonUsage({ computeSeconds: hours(15), periodStart: start, periodEnd: end, now: at(15) });
    expect(u).toMatchObject({ usedHours: 15, percent: 15, projectedPercent: 30, level: 'ok', daysLeft: 15 });
  });

  it('flags a fast pace before the allowance is close', () => {
    // 30 CU-hours in 10 days projects to 90 over the month.
    expect(assessNeonUsage({ computeSeconds: hours(30), periodStart: start, periodEnd: end, now: at(10) }).level).toBe('watch');
    // 40 CU-hours in 10 days projects to 120.
    expect(assessNeonUsage({ computeSeconds: hours(40), periodStart: start, periodEnd: end, now: at(10) }).level).toBe('warn');
  });

  it('warns at 70% and goes critical at 90%', () => {
    expect(assessNeonUsage({ computeSeconds: hours(70), periodStart: start, periodEnd: end, now: at(29) }).level).toBe('warn');
    expect(assessNeonUsage({ computeSeconds: hours(90), periodStart: start, periodEnd: end, now: at(29) }).level).toBe('critical');
  });

  it('does not project from the first day or two', () => {
    const u = assessNeonUsage({ computeSeconds: hours(12), periodStart: start, periodEnd: end, now: at(0.5) });
    expect(u.projectedPercent).toBeNull();
    expect(u.level).toBe('ok');
  });

  it('respects a different allowance', () => {
    expect(assessNeonUsage({ computeSeconds: hours(150), periodStart: start, periodEnd: end, limitHours: 300, now: at(29) }).percent).toBe(50);
  });
});

describe('neonAlertMessage', () => {
  const base = { computeSeconds: hours(95), periodStart: start, periodEnd: end, now: at(20) };
  it('stays quiet when usage is fine', () => {
    expect(neonAlertMessage(assessNeonUsage({ ...base, computeSeconds: hours(5) }))).toBeNull();
  });
  it('explains what is at stake when critical', () => {
    const m = neonAlertMessage(assessNeonUsage(base));
    expect(m?.critical).toBe(true);
    expect(m?.description).toContain('95 of 100 CU-hours');
    expect(m?.description).toContain('blocks every query');
  });
});
