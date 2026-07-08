# LWNRA Devotional — Engineering Handoff

> Snapshot written 2026-06-30 after a session of bug fixes, a refactor, and feature work.
> Branch model: work on `staging`, PR to `main` (prod). Deploys via Vercel.

---

## ⚠️ Action items that must happen OUTSIDE the code (do these first)

These are deploy/dashboard tasks — code alone won't fix them:

1. **Set `JWT_SECRET` in Vercel** for **Production AND Preview** (staging is a Preview deploy).
   Generate with `openssl rand -hex 32`. The admin login fails closed without it.
   Local `.env` already has a valid 64-char value.
2. **Add ElevenLabs & Cloudflare R2 Environment Variables in Vercel**:
   - `ELEVENLABS_API_KEY`: ElevenLabs API key.
   - `ELEVENLABS_MODEL_ID`: Set to `eleven_flash_v2_5`.
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` for audio storage.
3. **Redeploy staging + production.** Several recent fixes (login deadlock, cron time,
   verse alerts, and the full audio pipeline) only take effect on a new deploy.
4. **Confirm `DISCORD_WEBHOOK_URL`** is set (env var or via admin Settings) — the new
   verse-scrape failure alerts and audio-generation failures no-op silently without it.
5. **(Optional) Clear the Vercel build cache** + redeploy.

---

## What shipped this session (most recent first, all on `staging`)

- **Audio Narration (TTS) Integration with ElevenLabs & Cloudflare R2** ✅ DONE —
  - Backend Services: `audioScriptBuilder.ts`, `elevenlabs.ts`, `r2Storage.ts`, `voicePool.ts`, `audioGenerator.ts`.
  - API Routes: `/api/admin/audio/generate`, `/api/admin/audio/regenerate`, `/api/admin/audio/status/[devotionalId]`, `/api/admin/audio/script/[devotionalId]`, `/api/admin/audio/files`, `/api/admin/audio/files/bulk-delete`, `/api/admin/audio/voices`, `/api/admin/audio/voices/[id]`, `/api/audio/[devotionalId]`.
  - Admin UI: Expands inline inside CMS list, sub-tabs for Voice Pool, Storage Manager, and Generation logs.
  - Client UI: Embedded `AudioPlayerProvider`, `MiniPlayer` (sticky bottom), `FullPlayer` (scrolling SentenceScroller), and `ReaderPlayButton` next to the devotional title.
  - Cron: Automatic background generation inside scraper route for newly-scraped devotionals via `after()`.
- **Audio Experience Enhancements (Playback Volume, Crossfade & Mobile Auto-Hide)** ✅ DONE —
  - Playback Volume Controls: Embedded volume slider with dynamic gradient progress, mute toggle, and icon states (`VolumeX`, `Volume1`, `Volume2`) inside `FullPlayer.tsx` footer, defaulting to **50%** and persisting to `localStorage`.
  - Playback Crossfade (Fade-in/Fade-out): Configured `AudioPlayerProvider.tsx` to smoothly fade-in volume from 0 to target volume over 800ms when play starts or advances, and fade-out volume to 0 over 800ms when pausing.
  - Mobile Player Visibility: Updated `MiniPlayer.tsx` to keep the mobile mini player hidden until the user has clicked "Listen" (setting `hasInteracted` to `true`).
  - Install Close Button: Repositioned the close button (`X` icon) absolutely (`absolute top-2 right-2`) inside the `A2HSOnboarding.tsx` floating banner to prevent component squishing and alignment issues on narrow screens.
- `b0d79cf` feat: add volume controls, audio crossfade, hide mobile player initially, and position install dismiss button absolutely
- `dd3d633` feat: verse-scrape failure Discord alerts, graceful verse fallback UI,
  CMS "Fetch verses" button, cron → 4:15 AM PHT
- `ab506d8` refactor: extract pure text + date logic into tested `lib/` modules + Vitest
- `ee3b804` fix: highlight removal works on touch (tap to reveal Remove pill)
- `d86e069` chore: hide share-image button behind `ENABLE_SHARE_IMAGE` flag
- `4df1c88` fix: admin login deadlock (proxy guarded its own login route) + share-image hang
- `b24cded` feat: premium share-image typography (EB Garamond), context-aware citation
- `9346587` fix: mobile safe-area insets, dvh viewport, 44px tap targets

---

## Improvement backlog (with decisions made this session)

### Decided
- **Data persistence / accounts → DEFERRED on purpose.** Highlights, favorites, saved verses
  are localStorage-only and lost on cache-clear / device-switch / PWA reinstall. The fix is
  lightweight accounts (magic-link or Google) on the existing Prisma/Neon stack. Owner chose
  to leave this for now. Note: the "Saved hub" feature idea depends on this.
- **Sentry (error tracking) → WANTED, but HANDOFF ONLY — do not implement yet.** Owner likes
  the idea; capturing for a future session. Would catch client/API errors reactively-found
  today (the bad verse reference was noticed by a user, not by tooling).

### To do (greenlit)
1. ~~**CI: GitHub Action**~~ ✅ DONE — `.github/workflows/ci.yml` runs `npm ci` → lint →
   `npm test` → `npm run build` on push/PR to `main`/`staging`, with placeholder env
   (DATABASE_URL/JWT_SECRET/ADMIN_PASSWORD) so it's green without real secrets.
2. ~~**Auth/middleware integration test**~~ ✅ DONE — `app/api/admin/login/login.test.ts`
   covers correct-pw → 200 + Set-Cookie, wrong-pw → 401 (no cookie), unset ADMIN_PASSWORD
   → 500 (fail closed), and per-IP rate-limit → 429. Vitest `include` widened to `app/**`.
   (A proxy.ts-level test would also be worthwhile but the login route was the deadlock site.)
3. ~~**Lint cleanup**~~ ✅ DONE — all 7 errors fixed, lint now exits 0 errors (137
   pre-existing warnings remain: minified `public/*.js` + `no-console`, out of scope).
   Fixes: `Date.now()` in render → lazy `useState` (AdminClientDashboard); `captureSelection`
   hoisting → moved helpers above the effect (DevotionalClientWrapper); unescaped quotes →
   `&ldquo;`/`&rdquo;`; SwipeableDrawer refs-during-render → mirrored measured heights into
   state (was NOT in the original list but was a real 7th error).
4. **Continue component decomposition.** `DevotionalClientWrapper.tsx` is ~2,450 lines,
   `AdminClientDashboard.tsx` ~1,500. Pure logic already extracted to `lib/` (tested), so the
   next safe step is hooks (`useHighlights`, `useTextSelection`, `useSwipeNav`) + subcomponents
   (archive drawer, calendar, reading view).
5. **Mobile-friendly `/admin`** (NEW request). `AdminClientDashboard` is desktop-oriented
   (sidebar nav, multi-column, tables). Needs responsive treatment so the owner can manage
   devotionals / scheduled queue / push analytics from a phone.
6. **Staging database** (NEW request). Currently staging + prod likely share one DB — risky
   for testing destructive actions (delete, schedule, scrape). Neon supports DB branching:
   create a staging branch DB and point the Preview env's `DATABASE_URL` at it. Lets you test
   scraping/CMS/cron safely without touching live data.
7. **Bible API resilience.** Verse scraping depends entirely on bolls.life (single point of
   failure). Consider a fallback source or "last known good" cache.
8. **Login rate limiting** is per-instance in-memory (own code comment calls it a speed bump).
   Back with Vercel KV / Upstash if abuse ever matters.

### Feature ideas (from earlier discussion, still standing)
- **Audio narration (TTS).** Top pick for a devotional — hands-free listening. v1 = browser
  `SpeechSynthesis` (free, no backend).
- **Daily reminder notifications.** Push pipeline + scheduled queue + analytics already exist;
  let users pick a time and get nudged. Biggest retention lever, mostly wiring.
- **Saved hub** (highlights + bookmarks + favorites in one place). Depends on accounts above.

---

## Technical gotchas discovered this session (don't relearn the hard way)

- **`proxy.ts` IS the middleware.** Next.js 16 renamed `middleware.ts` → `proxy.ts`; the build
  log confirms `ƒ Proxy (Middleware)`. Its `matcher` covers `/api/admin/:path*`, so the guard
  MUST explicitly exclude `/api/admin/login` and `/api/admin/logout` or login deadlocks
  (you'd need a session to get a session). This already bit us once.
- **OG image route (`app/api/og/route.tsx`):**
  - Satori (next/og) **cannot** use `next/font` — needs raw font files.
  - Fonts must be **static** TTF. Variable fonts crash Satori
    (`Cannot read properties of undefined (reading '256')`). EB Garamond was instanced to
    static wght=400 and vendored in `public/fonts/`. `.woff2` is NOT supported by Satori.
  - Read fonts from disk via `fs.readFile`, NOT an HTTP self-fetch — the self-fetch pattern
    hangs serverless cold starts (caused the share button to spin forever).
- **`ENABLE_SHARE_IMAGE` flag** (top of `DevotionalClientWrapper.tsx`) = `false`. The
  highlight→image share button is built + working but hidden from users. Flip to `true` to
  re-enable; `handleShareImage` and `/api/og` are fully intact.
- **Cron** is `15 20 * * *` (UTC) in `vercel.json` = **4:15 AM Manila** (UTC+8). All app date
  formatting uses `Asia/Manila` (centralized in `lib/format/date.ts`).
- **localStorage keys** (personal data, no sync): `lwnra_favorites`, `lwnra_verse_bookmarks`,
  `lwnra_highlights_<devotionalId>`, `lwnra_font_size`, `lwnra_font_theme`,
  `lwnra_text_color_option`, `lwnra_preferred_translation`, `lwnra_reading_history`, `lwnra_audio_volume`.

---

## Project commands

- `npm run dev` — local dev
- `npm run build` — prod build (`prisma generate && next build`)
- `npm test` / `npm run test:watch` — Vitest (currently `lib/text/highlight`, `lib/format/date`)
- `npm run lint` — eslint (has tolerated pre-existing errors; see backlog #3)

## Key files

- `components/DevotionalClientWrapper.tsx` — main reader (~2,450 lines; refactor target)
- `components/AdminClientDashboard.tsx` — admin (~1,500 lines; desktop-only, mobile target)
- `proxy.ts` — auth middleware (admin pages + API guard)
- `lib/auth.ts` — JWT sign/verify (needs `JWT_SECRET`)
- `lib/services/bibleService.ts` — verse scraping (bolls.life), `fetchAndCacheScripture`,
  `fetchScriptureTranslations` (fetch-only, used by CMS)
- `lib/services/discord.ts` — shared alert helper
- `app/api/scrape/route.ts` — daily cron pipeline (FB scrape + verse cache + alerts)
- `app/api/admin/scrape-devotional/route.ts` — CMS fetch-verses endpoint
- `lib/text/highlight.ts`, `lib/format/date.ts` — extracted pure logic (tested)
