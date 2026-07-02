# LWNRA Devotional Web Application

A distraction-free web portal for the daily devotionals of Living Word NRA. The application automatically scrapes scheduled posts from the church's official Facebook Page and organizes them into a clean, typography-focused reading interface, eliminating the noise and distractions of social media platforms.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, React 19, TypeScript)
- **Styling**: Tailwind CSS
- **ORM & Database**: Prisma ORM with Neon (Serverless PostgreSQL)
- **Authentication**: JWT-based session security (`jose`)
- **Scraper & Pipeline**: Meta Graph API integration
- **Deployment & Automation**: Vercel Serverless Hosting with Vercel Cron Jobs
- **PWA & Caching**: `@ducanh2912/next-pwa` for offline service worker support

---

## System Architecture

The dashboard functions as a synchronization and rendering pipeline:

```mermaid
graph TD
    FB[Facebook Page Post] -->|Vercel Cron / Admin Manual Trigger| API[Next.js API: /api/scrape]
    API -->|Parse Message Text| Parser[Devotional Parsing Engine]
    Parser -->|Prisma ORM| DB[(Neon PostgreSQL)]
    DB -->|SSR Initial Load| Page[Next.js Server Page]
    Page -->|Serialized Data| Client[Client Wrapper Components]
    Client -->|Offline Favorites / Streaks| LS[(Browser Local Storage)]
```

1. **Scraping Pipeline**: Meta Graph API fetches Page feed posts. The parser runs text-processing regex to extract the Scripture, select verses, title, content body, and prayer response, using date-extraction overrides to handle pre-scheduled posts.
2. **Database Layer**: Parsed items are upserted into Neon PostgreSQL via Prisma, matching Facebook post IDs to prevent duplication.
3. **Rendering & Interactivity**: Pages are rendered server-side (SSR) for SEO and initial load speed, delegating client-side interactions to React Client wrappers.
4. **Offline Persistence**: PWA service workers cache assets, and bookmarked devotionals are saved locally in the browser to support reading without internet access.

---

## Core Features

- **Automated Scraping**: Runs daily via Vercel Cron or manually via the secure Admin Operations Dashboard to ingest and parse new devotionals.
- **Distraction-Free Reading UI**: Muted aesthetic design with dark/light themes, serif typography, and inline font size controls (A- / A+) for accessibility.
- **Calendar & List Explorer**: Comprehensive archive allowing users to explore past devotionals using either a grouped list view or an interactive calendar grid.
- **Offline Mode & Favorites**: Users can bookmark devotionals to save them in local browser storage, allowing full-text offline reading when internet access is unavailable.
- **Subtle Streak Tracker**: Muted footer streak counter tracking daily reading consistency using browser local storage to encourage quiet time habits.
- **Web Sharing & Dynamic OpenGraph**: Integrated sharing sheet (Web Share API) alongside Next.js dynamic OpenGraph image generation (`/api/og` using `next/og`) for visual preview cards when links are shared.
- **CMS Content Editor**: Secure admin interface permitting modification and formatting corrections of database-stored devotionals (full CRUD operations).
- **Token Health Monitor**: Calculates and displays Facebook Access Token age and days remaining until 60-day expiry inside the admin panel.
- **Discord Monitoring Webhook**: Integrated error notifications that automatically send detailed embeds to a Discord channel if the scraping pipeline encounters failures.
- **Audio Narration & Experience**: Realistic ElevenLabs TTS audio narration integrated directly into the reader with full player drawers, interactive sentence syncing, custom volume controls, smooth play/pause crossfading, and mobile layout optimizations.

