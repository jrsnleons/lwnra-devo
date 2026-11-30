import { prisma } from '@/lib/db';
import { deleteDevotionalAudio } from './r2Storage';

/**
 * How long things are kept. The database itself has no size limit on Hostinger,
 * so these are about keeping the archive useful and R2 storage in check
 * (audio is ~3.4 MB per devotional, ~1.3 GB a year; R2's free tier is 10 GB).
 */
export const RETENTION = {
  /** Devotionals AND their audio files in R2. */
  devotionalDays: 365,
  /** Raw analytics events: a little over a year, so a month can be compared with the same month last year. */
  analyticsDays: 400,
  /** Nightly sync history shown in admin. */
  cronLogDays: 90,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const before = (days: number, now: number) => new Date(now - days * DAY_MS);

export interface RetentionResult {
  devotionals: number;
  audioFolders: number;
  audioFailures: number;
  analyticsEvents: number;
  cronLogs: number;
}

/**
 * Delete what's past its keep date. Audio files are removed from R2 first;
 * a devotional whose audio couldn't be deleted is kept and retried next run,
 * so no file is left behind without a row pointing at it.
 */
export async function runRetention(now = Date.now()): Promise<RetentionResult> {
  const old = await prisma.devotional.findMany({
    where: { createdTime: { lt: before(RETENTION.devotionalDays, now) } },
    select: { id: true, audioSections: { select: { id: true }, take: 1 } },
  });

  const removable: string[] = [];
  let audioFolders = 0;
  let audioFailures = 0;
  for (const d of old) {
    if (d.audioSections.length > 0) {
      try {
        await deleteDevotionalAudio(d.id);
        audioFolders++;
      } catch (err) {
        audioFailures++;
        console.error(`retention: couldn't delete audio for ${d.id}, keeping it for now`, err);
        continue;
      }
    }
    removable.push(d.id);
  }

  // Audio rows and scripture rows go with the devotional (onDelete: Cascade).
  const [devotionals, analyticsEvents, cronLogs] = await Promise.all([
    removable.length
      ? prisma.devotional.deleteMany({ where: { id: { in: removable } } }).then(r => r.count)
      : Promise.resolve(0),
    prisma.analyticsEvent
      .deleteMany({ where: { createdAt: { lt: before(RETENTION.analyticsDays, now) } } })
      .then(r => r.count),
    prisma.cronLog.deleteMany({ where: { triggeredAt: { lt: before(RETENTION.cronLogDays, now) } } }).then(r => r.count),
  ]);

  return { devotionals, audioFolders, audioFailures, analyticsEvents, cronLogs };
}
