# Moving the database off Neon

Status (2026-11-30): **Phases 1 and 2 are built and tested locally on this branch.
Phase 0 (on Hostinger), Phase 3 (switch-over) and Phase 4 (backups) are not done.**
Pick this up once the Hostinger site has run for a week or two.

> **Do not merge this branch into `perf/static-pages` (or whatever Hostinger deploys)
> before the switch-over.** This branch only speaks SQLite: with the current
> Postgres `DATABASE_URL`, the Hostinger build would fail at `prisma migrate deploy`.

## What's done on this branch

| | |
|---|---|
| Schema | `provider = "sqlite"`; `verses` and `reflectionQuestions` are `Json` (string arrays) |
| Client | `lib/db.ts` uses `@prisma/adapter-better-sqlite3`; Neon/pg adapters removed |
| Lists | `lib/stringList.ts` (`asStringList`, `withStringLists`) at every read |
| Search | `mode: 'insensitive'` removed (SQLite `LIKE` already ignores case); checked "saul" finds "Saul" |
| Raw SQL | stats counter rewritten for SQLite (and cast to integer, so counts stay "7" not "7.0"); runtime `ALTER TABLE` patch removed |
| Admin | Neon compute meter replaced by a "Database" panel: file size, devotional count, oldest date |
| Migrations | `prisma/migrations/…_init`; `npm run build` now runs `prisma migrate deploy` first |
| Copy script | `scripts/copy-neon-to-sqlite.mts`: read-only on Neon; checks row counts, ids and every devotional's date |
| npm | `allowScripts` approves `better-sqlite3`'s install script; `pg` is now a dev dependency (copy script only) |

Tested locally against a full copy of production (179 devotionals, 1,888 rows, 8.9 MB):
`npm test` (125 pass), `npm run build`, reader pages, archive and search, `/d/[id]`,
old `?id=` redirect, OG image, audio data, an authorized scrape, every admin page,
creating/editing/deleting a devotional, and the stats counter. Not tested end to end:
saving a real push subscription (the app rejects fake push addresses).

Bugs caught and fixed while testing: dates were 8 hours off when copying from a
Manila-time machine (Postgres timestamps are now read as UTC), and the stats counter
stored "7.0".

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

The original temp address (motivated-sandybrown-whale-71.hostingersite.com) is now the
**live** site, so this needs a second, throwaway Hostinger website (the Business plan
allows several). Create one in hPanel, set its env vars (same as live, but
`DATABASE_URL=file:/home/u937106070/devo-staging-data/devo.db`), and deploy this branch
to it. Then check:

1. **Native driver installs.** The build log should show better-sqlite3 installed and
   the site should load (the home page needs the database). `package.json` already
   approves its install script under `allowScripts`. If it fails, try
   `@prisma/adapter-libsql`, or fall back to MySQL.
2. **Migrations run.** The build runs `prisma migrate deploy`, which creates the file and
   folder. Confirm the file exists outside the deploy folder.
3. **The file survives a deploy.** Hostinger builds into versioned folders and switches
   a `current` link (`hbuilds/…`, see the deploy log). Create a devotional in admin,
   redeploy, confirm it's still there.
4. **One process, local disk.** Check (SSH or hPanel) that only one Node process serves
   the app and the home folder is local disk, not a network mount (SQLite locking is
   unsafe on NFS). If either fails, use MySQL.

Delete the throwaway website afterwards.

## Phase 1: code changes — done on this branch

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

## Phase 2: copy the data — script done and tested

`scripts/copy-neon-to-sqlite.mts`:

1. Read every table from Neon (old Prisma client or plain `pg`).
2. Write to the new database in dependency order: `Devotional` → `ScriptureVerse`,
   `DevotionalAudio` → the rest.
3. Convert `verses` / `reflectionQuestions` arrays to JSON. Keep ids and timestamps
   exactly as they are (audio URLs and `/d/[id]` links depend on the ids).
4. Print row counts on both sides; the script fails if any table differs.

Run it locally first and click through the reader and admin against the local copy.

## Phase 3: switch over (30 minutes, early afternoon Manila time)

Do it well clear of the 4:15 AM scrape. Live site = the Hostinger website behind
devo.livingwordnra.com (auto-deploys `perf/static-pages`, or `main` once merged).

1. **Make the database file.** On your Mac, from this branch:
   ```bash
   DATABASE_URL="file:./data/devo.db" npx prisma migrate deploy
   SOURCE_DATABASE_URL="<Neon URL from .env>" DATABASE_URL="file:./data/devo.db" node scripts/copy-neon-to-sqlite.mts --replace
   ```
   It must end with "All tables match." Admin edits after this point are lost, so
   don't edit in admin until step 5 is done.
2. **Upload it** to `/home/u937106070/devo-data/devo.db` (hPanel File Manager or SFTP).
   Upload only `devo.db`; if `devo.db-wal` exists locally, run
   `sqlite3 data/devo.db "PRAGMA wal_checkpoint(TRUNCATE)"` first so everything is in
   the main file.
3. **Point the site at it.** In hPanel: set `DATABASE_URL=file:/home/u937106070/devo-data/devo.db`,
   remove `NEON_API_KEY` and `NEON_PROJECT_ID`.
4. **Deploy this branch** (merge it into the deployed branch, or switch the site's Git
   branch to it). The build applies migrations (none pending) and builds pages from the file.
5. **Check:** home page, archive and search, one `/d/` page, admin login, the System
   page's Database panel, audio, a push test to yourself, and `/api/scrape` with the
   cron secret (it should say "Skipped … already exists").
6. **Rollback:** switch the site back to the previous branch and set `DATABASE_URL` back
   to the Neon URL, then rebuild. Both are needed: the old code only speaks Postgres,
   this code only speaks SQLite. Anything written to SQLite in between (stats, new
   subscriptions, edits) stays behind in the file.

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
