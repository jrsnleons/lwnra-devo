import { prisma } from '@/lib/db';
import { addDays, manilaDayKey } from '@/lib/format/manila';
import { createStatBuffer } from './statBuffer';

/**
 * First-party reader counts for the admin dashboard, kept in SystemMeta as one
 * row per kind per Manila day ("STAT:read:2026-10-20" → "42"). The browser
 * reports each kind at most once per device per day, so a count is roughly the
 * number of people, not page loads. No cookies and nothing personal is stored.
 */

export const STAT_KINDS = ['read', 'listen'] as const;
export type StatKind = (typeof STAT_KINDS)[number];

export const isStatKind = (v: unknown): v is StatKind => typeof v === 'string' && (STAT_KINDS as readonly string[]).includes(v);

const key = (kind: StatKind, day: string) => `STAT:${kind}:${day}`;

const FLUSH_INTERVAL_MS = 30 * 60 * 1000;

async function writeCounts(counts: Map<string, number>): Promise<void> {
  // Sequential on purpose: a single awake connection, no burst of parallel queries.
  for (const [k, n] of counts) {
    await prisma.$executeRaw`
      INSERT INTO "SystemMeta" ("key", "value") VALUES (${k}, ${String(n)})
      ON CONFLICT ("key") DO UPDATE SET "value" =
        CAST(CAST(COALESCE(NULLIF("SystemMeta"."value", ''), '0') AS INTEGER) + CAST(${n} AS INTEGER) AS TEXT)`;
  }
}

const buffered = createStatBuffer(writeCounts, FLUSH_INTERVAL_MS);

/**
 * Adds one to today's count. Bumps are batched in memory and written at most
 * every 30 minutes so a visit doesn't wake the database. Each write is a single
 * statement, so concurrent instances don't lose counts.
 */
export async function bumpStat(kind: StatKind, now = new Date()): Promise<void> {
  await buffered(key(kind, manilaDayKey(now)));
}

export interface DayCount {
  day: string;
  read: number;
  listen: number;
}

/** The last `days` Manila days, oldest first, with zeros for quiet days. */
export async function getDailyStats(days: number, now = new Date()): Promise<DayCount[]> {
  const today = manilaDayKey(now);
  const keys = Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
  const rows = await prisma.systemMeta.findMany({
    where: { key: { in: keys.flatMap(d => STAT_KINDS.map(k => key(k, d))) } },
  });
  const value = (k: string) => Number(rows.find(r => r.key === k)?.value) || 0;
  return keys.map(day => ({ day, read: value(key('read', day)), listen: value(key('listen', day)) }));
}
