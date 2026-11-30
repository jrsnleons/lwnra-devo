import { prisma } from '@/lib/db';

export interface DatabaseInfo {
  /** Data + index size of every table, in bytes (MySQL's own estimate). */
  bytes: number;
  devotionals: number;
  oldest: Date | null;
  /** Analytics rows kept (they're pruned after 400 days). */
  events: number;
}

/** How big the database is and how far back the archive goes, for the admin System page. */
export async function getDatabaseInfo(): Promise<DatabaseInfo> {
  const [size, devotionals, oldest, events] = await Promise.all([
    prisma.$queryRaw<{ bytes: number | bigint | string | null }[]>`
      SELECT SUM(data_length + index_length) AS bytes
      FROM information_schema.tables WHERE table_schema = DATABASE()`,
    prisma.devotional.count(),
    prisma.devotional.findFirst({ orderBy: { createdTime: 'asc' }, select: { createdTime: true } }),
    prisma.analyticsEvent.count(),
  ]);
  return { bytes: Number(size[0]?.bytes ?? 0), devotionals, oldest: oldest?.createdTime ?? null, events };
}
