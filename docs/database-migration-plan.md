# Moving the database off Neon

Status: **plan, not started.** Written 2026-11-30, right after the move to Hostinger.
Pick this up once the Hostinger site has run for a week or two.

## Why move at all

- **Neon's free tier caused the Oct 28 – Nov 1 outage** (compute-hours ran out).
- **The scraper deletes devotionals older than 180 days** only to stay inside that
  free tier (`app/api/scrape/route.ts`, `pruneOldDevotionals(180)`). The archive
  could keep everything if storage weren't metered.
- **Several design choices exist only to avoid waking Neon**: stats are buffered in
  memory and written every 30 minutes (`lib/services/siteStats.ts`), and the
  admin has a compute-hours meter (`lib/services/neonUsage.ts`).
- **The app now runs on one Hostinger server.** A database on that same server has
  no network hop to Singapore and no quota.

Reasons to wait: the pre-built reader pages (perf/static-pages) already cut database
use a lot, and that alone may keep Neon under its limits. Check the Neon meter in
admin for a week or two before starting.

## How big the job is

Measured on 2026-11-30:

| Table | Rows | Size |
|---|---|---|
| DevotionalAudio | 871 | 4.1 MB |
| ScriptureVerse | 356 | 0.7 MB |
| Devotional | 179 | 0.8 MB |
| AudioGenerationLog | 162 | 0.1 MB |
| PushCampaign | 149 | 0.1 MB |
| CronLog | 107 | 0.1 MB |
| SystemMeta | 34 | — |
| PushSubscription | 27 | 0.1 MB |
| VoicePool | 4 | — |
| **Total** | **~1,900** | **14 MB** |

This is a very small database. Copying it takes seconds.

## Options

| | **SQLite file on Hostinger** (recommended) | MySQL on Hostinger | Stay on Neon |
|---|---|---|---|
| What it is | One file next to the app | Hostinger's MariaDB on the same server | What we have |
| Cost / quota | None | Included in Business plan | Free tier, compute-hours limit |
| Speed | Fastest (in-process, no network) | Fast (localhost) | Network round trip to Singapore, cold starts |
| Backups | We set them up (daily copy to R2) | Hostinger's daily backups + phpMyAdmin | Neon's history/branches |
| Code changes | Same list below | Same list below | None |
| Risk | Must confirm the file survives deploys and the native driver installs | Low | Another outage if the quota runs out |

**Recommendation: SQLite**, if the Phase 0 check passes. At 14 MB and one server,
a database server is more machinery than this app needs. MySQL is the fallback:
almost all the code changes below are the same for both, so the choice can wait
until Phase 0 is done.

## Phase 0: prove SQLite works on Hostinger (1 hour, no user impact)

Do these on the temp address before changing any real code:

1. **Native driver installs.** Add `better-sqlite3` and `@prisma/adapter-better-sqlite3`
   on a throwaway branch and deploy. Hostinger's npm printed
   `install-scripts … not yet covered by allowScripts` warnings for prisma, sharp and
   esbuild. Confirm better-sqlite3's prebuilt binary actually loads at runtime (a test
   route that opens a database and runs `select 1`). If it doesn't, try
   `@prisma/adapter-libsql`, or fall back to MySQL.
2. **The file survives a deploy.** Hostinger builds into versioned folders and switches
   a `current` link (`hbuilds/…`, see the deploy log). The database must live
   **outside** that, e.g. `/home/u937106070/devo-data/devo.db`. Write a row, redeploy,
   confirm the row is still there.
3. **One process, local disk.** Check that only one Node process serves the app and
   that the home folder is local disk, not a network mount (SQLite locking is unsafe on
   NFS). If either fails, use MySQL.

## Phase 1: code changes (half a day)

All on this branch, tested locally against a copy of the data.

1. **Prisma provider and driver** — `prisma/schema.prisma`: `provider = "sqlite"`
   (or `"mysql"`). `lib/db.ts`: replace the Neon/pg adapter choice with
   `PrismaBetterSQLite3` (or `PrismaMariaDb`). Drop `@prisma/adapter-neon`,
   `@neondatabase/serverless`, `@prisma/adapter-pg` and `pg` once nothing uses them.
2. **Text arrays become JSON** — `Devotional.verses` and `Devotional.reflectionQuestions`
   are Postgres `String[]`, which SQLite and MySQL don't have. Change both to `Json`
   and add one helper that reads them back as `string[]`. Touch points:
   `lib/services/devotionalService.ts` (writes), `lib/queries.ts` and
   `lib/admin/data.ts` (reads). The parser already produces `string[]`.
3. **Case-insensitive search** — `mode: 'insensitive'` is Postgres-only. Remove it in
   `lib/queries.ts` (4 places) and `lib/admin/data.ts` (1 line, 2 fields). SQLite `LIKE` and
   MySQL's default collation already ignore case for plain English text.
4. **Raw SQL** —
   - `lib/services/siteStats.ts`: the stat counter upsert uses Postgres
     `::int`/`::text` casts. SQLite: `INSERT … ON CONFLICT("key") DO UPDATE SET
     "value" = CAST(CAST("value" AS INTEGER) + ? AS TEXT)`. MySQL: `ON DUPLICATE KEY
     UPDATE`, with backticks instead of double quotes.
   - `lib/services/audioUsage.ts`: `ensureUsageColumns()` runs
     `ALTER TABLE … ADD COLUMN IF NOT EXISTS` at runtime. Both columns are already in
     the schema, so delete the function and its 3 calls (`audioGenerator.ts`, `api/admin/audio/usage`, `api/admin/audio/logs`).
5. **Neon-only features** — remove the Neon compute meter
   (`lib/services/neonUsage.ts`, `lib/admin/neonUsage.ts`,
   `components/admin/system/DatabaseUsage.tsx`, the check in `app/admin/layout.tsx`)
   or replace it with "database file size". Remove the `NEON_API_KEY` and
   `NEON_PROJECT_ID` env vars afterwards.
6. **Schema as migrations** — there is no `prisma/migrations` folder today (the
   schema was pushed directly). Create an initial migration for the new provider with
   `prisma migrate dev --name init` so future changes are tracked.
7. **Tests** — `npm test` and `npm run build` must pass. Update any test that builds
   `verses` / `reflectionQuestions` rows.

Optional later, once the database is local and free:

- Keep the whole archive: stop pruning devotionals after 180 days.
- Write stats directly instead of the 30-minute in-memory buffer.

## Phase 2: copy the data (1 hour)

Write `scripts/copy-neon-to-sqlite.ts`:

1. Read every table from Neon (old Prisma client or plain `pg`).
2. Write to the new database in dependency order: `Devotional` → `ScriptureVerse`,
   `DevotionalAudio` → the rest.
3. Convert `verses` / `reflectionQuestions` arrays to JSON. Keep ids and timestamps
   exactly as they are (audio URLs and `/d/[id]` links depend on the ids).
4. Print row counts on both sides; the script fails if any table differs.

Run it locally first and click through the reader and admin against the local copy.

## Phase 3: switch over (30 minutes, early afternoon Manila time)

Do it well clear of the 4:15 AM scrape.

1. Deploy the branch to the temp address with `DATABASE_URL=file:/home/u937106070/devo-data/devo.db`.
2. Run the copy script against production Neon one last time; check the counts.
3. Change `DATABASE_URL` on Hostinger and rebuild (the reader pages are built from
   the database).
4. Check: home page, archive, one `/d/` page, admin login, audio, a push test to
   yourself, and `/api/scrape` with the cron secret (it should "skip — already exists").
5. **Rollback:** set `DATABASE_URL` back to Neon and rebuild. Anything written to the
   new database in between (stats, new subscriptions) would be lost, so decide quickly.

Keep Neon untouched for 30 days, then delete the project.

## Phase 4: backups (1 hour)

SQLite backups are on us:

- A daily Hostinger cron (e.g. 5:00 AM Manila, after the scrape) that makes a safe copy
  with SQLite's backup API (not a plain `cp` of a live file) and uploads it to the R2
  bucket under `backups/`, keeping the last 14.
- Write down the restore steps (download from R2, stop app, replace file, start app)
  and try them once.

With MySQL, Hostinger's daily backups cover this; still worth a weekly export to R2.

## Order of work

1. Watch Neon usage on the new setup for 1–2 weeks.
2. Phase 0 on a throwaway branch. Decide SQLite or MySQL.
3. Phase 1 + 2 on this branch, locally.
4. Phase 3 and 4 together on a quiet afternoon.

Rough total: 1–1.5 days of work, about 30 minutes of risk at switch-over.
