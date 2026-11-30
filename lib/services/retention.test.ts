import { beforeEach, describe, expect, it, vi } from 'vitest';

// Prisma and R2 are mocked: no database or network calls happen.
const findMany = vi.fn();
const deleteDevotionals = vi.fn(async (_a: unknown) => ({ count: 0 }));
const deleteEvents = vi.fn(async (_a: unknown) => ({ count: 7 }));
const deleteCronLogs = vi.fn(async (_a: unknown) => ({ count: 2 }));
const deleteDevotionalAudio = vi.fn(async (_id: string) => {});

vi.mock('@/lib/db', () => ({
  prisma: {
    devotional: { findMany: (a: unknown) => findMany(a), deleteMany: (a: unknown) => deleteDevotionals(a) },
    analyticsEvent: { deleteMany: (a: unknown) => deleteEvents(a) },
    cronLog: { deleteMany: (a: unknown) => deleteCronLogs(a) },
  },
}));
vi.mock('./r2Storage', () => ({ deleteDevotionalAudio: (id: string) => deleteDevotionalAudio(id) }));

const { runRetention, RETENTION } = await import('./retention');

const NOW = Date.UTC(2027, 11, 1);
const DAY = 24 * 60 * 60 * 1000;

describe('runRetention', () => {
  beforeEach(() => vi.clearAllMocks());

  it('looks for devotionals older than a year and deletes their audio, then the rows', async () => {
    findMany.mockResolvedValue([
      { id: 'with-audio', audioSections: [{ id: 'a1' }] },
      { id: 'text-only', audioSections: [] },
    ]);
    deleteDevotionals.mockResolvedValueOnce({ count: 2 });

    const r = await runRetention(NOW);

    const cutoff = (findMany.mock.calls[0][0] as { where: { createdTime: { lt: Date } } }).where.createdTime.lt;
    expect(cutoff.getTime()).toBe(NOW - RETENTION.devotionalDays * DAY);
    expect(deleteDevotionalAudio).toHaveBeenCalledTimes(1);
    expect(deleteDevotionalAudio).toHaveBeenCalledWith('with-audio');
    expect(deleteDevotionals).toHaveBeenCalledWith({ where: { id: { in: ['with-audio', 'text-only'] } } });
    expect(r).toEqual({ devotionals: 2, audioFolders: 1, audioFailures: 0, analyticsEvents: 7, cronLogs: 2 });
  });

  it('keeps a devotional whose audio could not be deleted, so no file is orphaned', async () => {
    findMany.mockResolvedValue([
      { id: 'r2-down', audioSections: [{ id: 'a1' }] },
      { id: 'fine', audioSections: [{ id: 'a2' }] },
    ]);
    deleteDevotionalAudio.mockRejectedValueOnce(new Error('R2 unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const r = await runRetention(NOW);

    expect(deleteDevotionals).toHaveBeenCalledWith({ where: { id: { in: ['fine'] } } });
    expect(r.audioFailures).toBe(1);
  });

  it('skips the devotional delete entirely when nothing is old enough', async () => {
    findMany.mockResolvedValue([]);
    await runRetention(NOW);
    expect(deleteDevotionals).not.toHaveBeenCalled();
    const eventsCutoff = (deleteEvents.mock.calls[0][0] as { where: { createdAt: { lt: Date } } }).where.createdAt.lt;
    expect(eventsCutoff.getTime()).toBe(NOW - RETENTION.analyticsDays * DAY);
  });
});
