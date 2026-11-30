# Moving the database off Neon to Hostinger MySQL

Status (2026-11-30): **code is done and tested locally on this branch** (MySQL, one-year
retention, first-party analytics). **Not deployed.** Left to do: create the MySQL
database in hPanel, copy the data, switch over (Phase 3), and confirm the country header
(Phase 4). Pick this up once the Hostinger site has run for a week or two.

> **Do not merge this branch into the deployed branch before the switch-over.** This code
> only speaks MySQL; with the live Neon `DATABASE_URL`, the Hostinger build would fail at
> `prisma migrate deploy`.

## Why

- **Neon's free tier caused the Oct 28 – Nov 1 outage** (compute-hours ran out).
- **The scraper deleted devotionals older than 180 days** only to stay inside that tier.
- **Several choices existed only to avoid waking Neon**: stats buffered for 30 minutes,
  a compute-hours meter, long cache times.
- **The app now runs on one Hostinger server.** Hostinger's MySQL is on the same machine:
  no network hop to Singapore, no compute quota, daily backups by Hostinger, and
  phpMyAdmin to look at the data.
- **Vercel Analytics stopped with Vercel.** The replacement needs somewhere to store
  events; a real database is the right place.

SQLite was built first and also worked. MySQL was chosen for Hostinger-managed backups,
phpMyAdmin, many concurrent writes (analytics), and no native driver to install.

## What's on this branch

| | |
|---|---|
| Database | `provider = "mysql"`, `@prisma/adapter-mariadb` (pure JS), pool of 5 connections. `lib/db.ts` |
| Schema | Explicit sizes: long text is `TEXT`, URLs and push endpoints `VARCHAR(500)` (push endpoints already reach 198 characters, over MySQL's default 191). utf8mb4. |
| Lists | `verses` / `reflectionQuestions` are JSON arrays, read via `lib/stringList.ts` |
| Search | Postgres-only `mode: 'insensitive'` removed; MySQL's collation already ignores case |
| Raw SQL | stats counter uses `ON DUPLICATE KEY UPDATE`; runtime `ALTER TABLE` patch removed |
| Migrations | `prisma/migrations/…_init`; `npm run build` runs `prisma migrate deploy` first |
| Retention | `lib/services/retention.ts`, run by the nightly sync: devotionals **and their R2 audio** after 365 days, analytics events after 400 days, sync logs after 90. A devotional whose audio can't be deleted is kept and retried, so no file is orphaned. |
| Analytics | `AnalyticsEvent` table, `/api/collect`, `components/analytics/Tracker.tsx`, admin **Analytics** page. Replaces Vercel Analytics and Speed Insights (packages removed). See below. |
| Admin | Neon meter replaced by a Database panel (size, devotionals, oldest, analytics rows) |
| Copy script | `scripts/copy-neon-to-mysql.mts`: read-only on Neon; fails unless row counts, ids and every devotional's date match |

Storage check: audio is ~3.4 MB per devotional (500 MB for 145 today), so a year is about
1.3 GB, well inside R2's free 10 GB. The database itself is ~10 MB plus analytics.

### Analytics

Cookie-free and first-party. Nothing personal is stored: no IP address, and the visitor id
is random and replaced every Manila day (it counts people per day, can't follow anyone
across days). Browsers with Do Not Track / Global Privacy Control send nothing. Admin
visits, bots and link previews are ignored.

Recorded: page views (with source site, device, browser, system, country, installed app
or browser, new vs returning), reading to the end (and time taken), pressing Listen,
listening to the end, shares, saves, turning on reminders, real-visit page speed (LCP,
INP, CLS, FCP, TTFB), and script errors. Events are queued in the browser and sent every
5 seconds (or when the tab is hidden), and written to MySQL in batches every 10 seconds.

Admin → **Analytics** shows all of it for 7 / 30 / 90 days or a year. The Today page's
Visitors panel now uses it too.

### Tested locally (MariaDB, full copy of production: 179 devotionals, 1,888 rows)

`npm test` (134 pass), `npm run build`, every reader and admin page, search, writes
(create/edit/delete devotional, stats counter), and analytics end to end in a real
browser: events arrive with the right page, devotional, device and speed numbers; bots
and other sites are ignored; the Analytics page shows them.

Caught while testing: dates 8 hours off when copying from a Manila-time machine (fixed:
Postgres timestamps read as UTC); `returning` is a reserved word in MariaDB (quoted); a
191-character limit would have cut push endpoints (now 500).

## Phase 3: switch over (about 45 minutes, early afternoon Manila time)

Do it well clear of the 4:15 AM sync.

1. **Create the database** in hPanel → Databases → MySQL: e.g. database `u937106070_devo`,
   user `u937106070_devo`, a strong password. Note them.
2. **Let your Mac reach it for the copy.** hPanel → Remote MySQL → add your current IP for
   that database. The remote host name is shown there (`srvNNNN.hstgr.io`).
3. **Create the tables and copy the data** from this branch on your Mac:
   ```bash
   export DATABASE_URL="mysql://u937106070_devo:<password>@srvNNNN.hstgr.io:3306/u937106070_devo"
   npx prisma migrate deploy
   SOURCE_DATABASE_URL="<Neon URL from .env>" node scripts/copy-neon-to-mysql.mts
   ```
   It must end with "All tables match." Don't edit in admin from now until step 7.
4. **Remove your IP** from Remote MySQL again.
5. **Point the site at it.** hPanel → the devo site → Environment variables:
   `DATABASE_URL=mysql://u937106070_devo:<password>@127.0.0.1:3306/u937106070_devo`
   (127.0.0.1, not `localhost`), and delete `NEON_API_KEY` and `NEON_PROJECT_ID`.
6. **Deploy this branch** (merge into the deployed branch, or switch the site's branch).
7. **Check:** home page, archive and search, a `/d/` page, admin login, System → Database
   panel, audio, a push test to yourself, `/api/scrape` with the cron secret (should say
   "Skipped … already exists"), and after browsing a bit, Admin → Analytics shows visits.
8. **Rollback:** switch the site back to the previous branch **and** set `DATABASE_URL`
   back to the Neon URL, then rebuild. Both are needed. Anything written to MySQL in
   between stays behind there.

Keep Neon untouched for 30 days, then delete the project.

## Phase 4: after switching

- **Country header.** Hostinger's CDN doesn't document which header carries the visitor's
  country. `countryFrom()` in `lib/analytics/server.ts` tries the common names. If
  Analytics shows no countries after a day, find the header (log `request.headers` once
  in `/api/collect`) and add it.
- **Backups.** Hostinger backs up MySQL daily. For a copy you control, export weekly from
  phpMyAdmin (or `mysqldump`) to R2 or Google Drive.
- **Uptime monitor database check.** In `cloudflare/uptime-monitor/wrangler.toml`, set
  `DB_CHECK_EVERY_MINUTES = "5"` and redeploy the worker, so database outages are caught
  too (kept off on Neon so the checks don't keep it awake).
- **Shared-hosting limits.** If logs ever show "Too many connections", lower `POOL_SIZE`
  in `lib/db.ts`.
- **Service worker in the built-in test browser.** Locally, the in-app browser refuses to
  register the service worker (it works on the live site); that's why local test runs
  log a "Failed to register a ServiceWorker" error. Ignore it there.

## Later

See [improvement-roadmap.md](./improvement-roadmap.md) for what to do with the data.
