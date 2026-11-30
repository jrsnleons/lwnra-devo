# Improving the devotional site with the data

Written 2026-11-30 with the move to Hostinger and the new first-party analytics.
Everything here is a suggestion: check it against what Admin → Analytics actually shows
before building it. Most items name the number that would justify doing it.

## 1. The monthly look (15 minutes, first Monday of the month)

Open Admin → Analytics, set **30 days**, compare with the previous month (switch to 90 days
to see the trend). Write the numbers in a note so you can compare month to month.

| Look at | Healthy | If not, consider |
|---|---|---|
| Visitors per day, trend | flat or rising | Was there a sync failure (Today → sync heatmap)? A drop on days with no new devotional is normal. |
| Came back | 40%+ | §3 reminders, install prompt, "continue reading" |
| Installed app | 15%+ and rising | §3 install hint |
| Read to the end | 50%+ of those who opened one | §3 reading flow, look at the "Most read" table for long ones |
| Pressed Listen | watch the trend | §2 lock-screen controls, §3 Listen placement |
| Listened to the end | 60%+ | check which section people stop at (add later), audio length |
| Came from | Facebook should lead | if Facebook app is a big share, §3 in-app browser |
| Speed: LCP, INP, CLS | all "Good" | §2 |
| Errors | none repeating | each repeated error is a bug: fix the top one each month |
| Audience → notifications opened | 20%+ | wording and send time of the morning push |

Also each month: System → nightly sync (any failures?), Audio → ElevenLabs usage and
credits, Database panel size, and R2 storage (Cloudflare dashboard; should stay well under
10 GB with one-year retention).

## 2. Performance

Measured during the move: on Neon, the first audio request after idle took **5.2 s**
(database waking up); reader pages were already pre-built and fast (0.2–0.5 s).

1. **Switch to MySQL** (this branch). Removes the cold start entirely; audio and archive
   requests become local database reads.
2. **Shorter page refresh once on MySQL.** `app/page.tsx` refreshes every 6 hours only to
   avoid waking Neon. With a local database, 15–60 minutes is cheap and makes
   scheduled devotionals appear on time.
3. **Lock-screen and headphone controls for audio** (MediaSession API, not used today).
   Play/pause/skip from the lock screen and car, with the devotional title and artwork.
   High value for listeners, small change in `AudioPlayerProvider`.
4. **Watch LCP on phones.** A local test showed ~2.4 s on desktop for the home page. If
   Analytics shows phone LCP over 2.5 s: check the "new look" welcome dialog and fonts
   (preload only the weights used above the fold).
5. **Retire the old counters.** `/api/stats` and `lib/services/siteStats.ts` (the
   read/listen counts) duplicate the new analytics. After a month of both, switch the
   admin to analytics only and remove them: one fewer write per visit.
6. **Pre-generate share images** for the day's devotional during the nightly sync instead
   of on first request (the OG image takes ~1.3 s to draw).
7. **Dependencies.** `npm audit` reports 38 issues (3 critical) on Hostinger's build. Update
   in a separate branch and check the build.

## 3. Reading and listening experience

Pick by what the numbers say, one at a time, and compare the month before and after.

- **Install hint for iPhone** (if "Installed app" is low): iOS has no install prompt; a
  one-time, dismissible "Add to Home Screen" sheet after the second visit, with the
  share-button picture. Installed readers come back far more often.
- **Facebook in-app browser** (if "Facebook app" is a big share): it can't install the app
  or keep reminders. Show a small "Open in Safari / Chrome" note there only.
- **Continue where you left off** (if "Read to the end" is low on long devotionals):
  remember scroll position per devotional, like audio already resumes.
- **Reminder time choice** (if notification opens are low): let readers pick the hour;
  send per hour instead of all at once.
- **"A year ago today"** at the end of each devotional, now that a year is kept.
- **Series and topics** (if the archive is used): tag devotionals by book or theme so the
  archive can be browsed, not only searched.
- **Audio drop-off by section** (if "Listened to the end" is low): add the section name to
  `audio_complete` / a new `audio_section` event to see where people stop.

## 4. Reliability

- **Uptime check**: a free monitor (e.g. UptimeRobot) on the home page and `/api/archive`,
  alerting the Discord channel.
- **Error spike alert**: a daily check (in the nightly sync) that posts to Discord when
  analytics errors jump, or when no page views were recorded in 24 hours (tracking broken).
- **Backups you control**: a weekly MySQL export to R2 or Google Drive, and try a restore
  once.
- **Keep `.env` safe**: it's the only readable copy of the secrets.

## 5. Privacy

The analytics are designed to need no cookie banner: no cookies, no IP stored, no lasting
identifier, Do Not Track honored, one year of history. Keep it that way: don't add
third-party trackers, and don't store anything typed by readers in analytics.
