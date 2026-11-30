import { stat } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/db';

export interface DatabaseInfo {
  /** Size of the SQLite file plus its write-ahead log, in bytes. */
  bytes: number;
  devotionals: number;
  oldest: Date | null;
}

/** Path of the SQLite file named by DATABASE_URL ("file:/abs/path.db" or "file:./rel.db"). */
export function databaseFilePath(url = process.env.DATABASE_URL || 'file:./data/devo.db'): string {
  return path.resolve(url.replace(/^file:/, ''));
}

async function sizeOf(file: string): Promise<number> {
  try {
    return (await stat(file)).size;
  } catch {
    return 0;
  }
}

/** How big the database is and how far back the archive goes, for the admin System page. */
export async function getDatabaseInfo(): Promise<DatabaseInfo> {
  const file = databaseFilePath();
  const [main, wal, devotionals, oldest] = await Promise.all([
    sizeOf(file),
    sizeOf(`${file}-wal`),
    prisma.devotional.count(),
    prisma.devotional.findFirst({ orderBy: { createdTime: 'asc' }, select: { createdTime: true } }),
  ]);
  return { bytes: main + wal, devotionals, oldest: oldest?.createdTime ?? null };
}
