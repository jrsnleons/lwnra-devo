/**
 * Copy every table from the Neon Postgres database into the SQLite file.
 *
 *   SOURCE_DATABASE_URL="postgresql://…neon.tech/neondb?sslmode=require" \
 *   DATABASE_URL="file:./data/devo.db" \
 *   npx prisma migrate deploy && node scripts/copy-neon-to-sqlite.mts [--replace]
 *
 * - Reads Neon with plain `pg` (read-only: SELECT only, Neon is never changed).
 * - Writes SQLite through the app's own Prisma client, so JSON and dates are
 *   stored exactly the way the app reads them.
 * - Keeps every id and timestamp: /d/[id] links, audio file paths and push
 *   subscriptions depend on them.
 * - Refuses to write into a SQLite file that already has data unless you pass
 *   --replace, which empties it first.
 * - Fails (exit 1) if any table's row count or ids differ afterwards.
 */
import pg from 'pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const SOURCE = process.env.SOURCE_DATABASE_URL;
const TARGET = process.env.DATABASE_URL;
const REPLACE = process.argv.includes('--replace');

if (!SOURCE?.startsWith('postgres')) throw new Error('Set SOURCE_DATABASE_URL to the Neon connection string.');
if (!TARGET?.startsWith('file:')) throw new Error('Set DATABASE_URL to the SQLite file, e.g. file:./data/devo.db');

// Parents before children, so foreign keys are satisfied while inserting.
const TABLES = [
  'Devotional',
  'ScriptureVerse',
  'DevotionalAudio',
  'VoicePool',
  'AudioGenerationLog',
  'SystemMeta',
  'CronLog',
  'PushSubscription',
  'PushCampaign',
] as const;
type Table = (typeof TABLES)[number];

// Prisma model name → client property ("DevotionalAudio" → "devotionalAudio").
const delegateName = (t: Table) => t[0].toLowerCase() + t.slice(1);
// Primary key column per table (SystemMeta is keyed by "key").
const idColumn = (t: Table) => (t === 'SystemMeta' ? 'key' : 'id');

const models = new Map(Prisma.dmmf.datamodel.models.map(m => [m.name, m]));

// Prisma stores DateTime in Postgres as `timestamp without time zone`, holding UTC.
// `pg` would read those as the machine's local time (8 hours off on a Manila
// laptop), so parse them as UTC explicitly. OID 1114 = timestamp without time zone.
pg.types.setTypeParser(1114, (text: string) => new Date(text.replace(' ', 'T') + 'Z'));

/** Keep only the model's scalar columns and turn SQL NULL in JSON columns into Prisma.DbNull. */
function toCreateInput(table: Table, row: Record<string, unknown>): Record<string, unknown> {
  const model = models.get(table);
  if (!model) throw new Error(`No Prisma model named ${table}`);
  const out: Record<string, unknown> = {};
  for (const field of model.fields) {
    if (field.kind !== 'scalar') continue;
    const value = row[field.name];
    if (value === undefined) continue;
    out[field.name] = field.type === 'Json' && value === null ? Prisma.DbNull : value;
  }
  return out;
}

async function main() {
  const source = new pg.Client({ connectionString: SOURCE });
  const target = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: TARGET!, timeout: 5000 }) });
  await source.connect();

  try {
    const rows = new Map<Table, Record<string, unknown>[]>();
    for (const t of TABLES) {
      const res = await source.query(`SELECT * FROM "${t}"`);
      rows.set(t, res.rows);
      console.log(`read   ${t.padEnd(20)} ${res.rowCount}`);
    }

    const existing = await target.devotional.count();
    if (existing > 0 && !REPLACE) {
      throw new Error(`${TARGET} already has ${existing} devotionals. Pass --replace to empty it first.`);
    }

    await target.$transaction(
      async tx => {
        if (REPLACE) {
          for (const t of [...TABLES].reverse()) {
            await (tx as unknown as Record<string, { deleteMany: () => Promise<unknown> }>)[delegateName(t)].deleteMany();
          }
        }
        for (const t of TABLES) {
          const data = rows.get(t)!.map(r => toCreateInput(t, r));
          if (data.length === 0) continue;
          await (tx as unknown as Record<string, { createMany: (a: { data: unknown[] }) => Promise<unknown> }>)[
            delegateName(t)
          ].createMany({ data });
        }
      },
      { timeout: 120_000 }
    );

    // Check: same row count and the same set of ids in every table.
    let ok = true;
    for (const t of TABLES) {
      const id = idColumn(t);
      const want = new Set(rows.get(t)!.map(r => String(r[id])));
      const got = (await target.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT "${id}" AS id FROM "${t}"`)).map(r =>
        String(r.id)
      );
      const missing = [...want].filter(x => !got.includes(x));
      const same = got.length === want.size && missing.length === 0;
      ok &&= same;
      console.log(`${same ? 'ok    ' : 'DIFF  '} ${t.padEnd(20)} neon ${want.size}  sqlite ${got.length}${missing.length ? `  missing ${missing.length}` : ''}`);
    }

    // Dates drive which devotional is "today", so compare every one exactly.
    const copied = new Map(
      (await target.devotional.findMany({ select: { id: true, createdTime: true } })).map(d => [d.id, d.createdTime.getTime()])
    );
    const shifted = rows
      .get('Devotional')!
      .filter(r => copied.get(String(r.id)) !== (r.createdTime as Date).getTime());
    ok &&= shifted.length === 0;
    console.log(`${shifted.length === 0 ? 'ok    ' : 'DIFF  '} Devotional dates     ${shifted.length} differ`);

    // Readers and the nightly sync can then use the file at the same time.
    await target.$queryRawUnsafe('PRAGMA journal_mode = WAL');

    if (!ok) {
      console.error('\nCounts or ids differ. Do not switch over.');
      process.exitCode = 1;
    } else {
      console.log('\nAll tables match.');
    }
  } finally {
    await source.end();
    await target.$disconnect();
  }
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
