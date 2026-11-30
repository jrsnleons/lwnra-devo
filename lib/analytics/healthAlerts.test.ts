import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/services/discord', () => ({ DISCORD_RED: 1, DISCORD_AMBER: 2, sendDiscordAlert: vi.fn() }));
const { healthAlerts } = await import('./healthAlerts');

const normal = { pageViewsToday: 120, pageViewsBaseline: 110, errorsToday: 2, errorsBaseline: 1.5, topErrors: [] };

describe('healthAlerts', () => {
  it('says nothing on a normal day', () => {
    expect(healthAlerts(normal)).toEqual([]);
  });

  it('flags a day with no visits when there usually are some', () => {
    const [a] = healthAlerts({ ...normal, pageViewsToday: 0 });
    expect(a.title).toMatch(/No visits/);
    expect(a.description).toMatch(/about 110 page views/);
  });

  it('stays quiet about no visits before there is any history', () => {
    expect(healthAlerts({ ...normal, pageViewsToday: 0, pageViewsBaseline: 0 })).toEqual([]);
  });

  it('flags an error spike and lists the top errors', () => {
    const [a] = healthAlerts({ ...normal, errorsToday: 30, errorsBaseline: 2, topErrors: [{ detail: 'TypeError: x is undefined', count: 25 }] });
    expect(a.title).toMatch(/more errors/);
    expect(a.description).toContain('25× TypeError: x is undefined');
  });

  it('ignores small numbers and normal noise', () => {
    expect(healthAlerts({ ...normal, errorsToday: 8, errorsBaseline: 0 })).toEqual([]);
    expect(healthAlerts({ ...normal, errorsToday: 20, errorsBaseline: 10 })).toEqual([]);
  });
});
