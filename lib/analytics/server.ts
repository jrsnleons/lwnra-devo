import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { MAX_BATCH, VITAL_NAMES, isEventType, manilaDay } from './shared';

/** Crawlers, link previews and uptime checks: not readers. */
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|embedly|preview|whatsapp|telegram|discord|curl|wget|python|headless|lighthouse|pingdom|uptime/i;

export const isBot = (ua: string) => !ua || BOT.test(ua);

/** Rough device / browser / OS from the user agent. Coarse on purpose: no fingerprinting. */
export function parseUserAgent(ua: string): { device: string; browser: string; os: string } {
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Other';
  // In-app browsers first: they also claim to be Safari/Chrome.
  const browser = /FBAN|FBAV|FB_IAB/.test(ua)
    ? 'Facebook app'
    : /Instagram/.test(ua)
      ? 'Instagram app'
      : /Messenger/.test(ua)
        ? 'Messenger'
        : /SamsungBrowser/.test(ua)
          ? 'Samsung Internet'
          : /Edg\//.test(ua)
            ? 'Edge'
            : /OPR\/|Opera/.test(ua)
              ? 'Opera'
              : /Firefox|FxiOS/.test(ua)
                ? 'Firefox'
                : /CriOS|Chrome\//.test(ua)
                  ? 'Chrome'
                  : /Safari\//.test(ua)
                    ? 'Safari'
                    : 'Other';
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))
    ? 'tablet'
    : /Mobi|iPhone|iPod|Android/.test(ua)
      ? 'phone'
      : 'desktop';
  return { device, browser, os };
}

/**
 * The visitor's country from the CDN's header. Hostinger's CDN header name isn't
 * documented; these are the common ones. Two uppercase letters or null.
 */
export function countryFrom(headers: Headers): string | null {
  for (const h of ['x-country-code', 'cf-ipcountry', 'x-hcdn-country', 'x-geo-country', 'x-vercel-ip-country']) {
    const v = headers.get(h)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v) && v !== 'XX') return v;
  }
  return null;
}

/** "m.facebook.com", "l.facebook.com" → "facebook.com", so one source isn't split across hosts. */
export function sourceHost(host: string | null): string | null {
  if (!host) return null;
  const h = host.toLowerCase().replace(/^www\./, '');
  for (const site of ['facebook.com', 'instagram.com', 'messenger.com', 'google.com', 'youtube.com', 't.co']) {
    if (h === site || h.endsWith(`.${site}`)) return site;
  }
  return h;
}

const str = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Turn a request body into rows, dropping anything malformed. */
export function toRows(
  body: unknown,
  ctx: { ua: string; country: string | null; now?: Date },
): Prisma.AnalyticsEventCreateManyInput[] {
  const events = (body as { events?: unknown })?.events;
  if (!Array.isArray(events)) return [];
  const now = ctx.now ?? new Date();
  const day = manilaDay(now);
  const { device, browser, os } = parseUserAgent(ctx.ua);
  const rows: Prisma.AnalyticsEventCreateManyInput[] = [];
  for (const raw of events.slice(0, MAX_BATCH)) {
    const e = raw as Record<string, unknown>;
    if (!isEventType(e?.type)) continue;
    const path = str(e.path, 255);
    const visitor = str(e.visitor, 32);
    if (!path?.startsWith('/') || !visitor || !/^[a-f0-9]{8,32}$/.test(visitor)) continue;
    const name = str(e.name, 32);
    if (e.type === 'vital' && !(VITAL_NAMES as readonly string[]).includes(name ?? '')) continue;
    rows.push({
      createdAt: now,
      day,
      type: e.type,
      path,
      devotionalId: str(e.devotionalId, 64),
      visitor,
      returning: e.returning === true,
      device,
      browser,
      os,
      standalone: e.standalone === true,
      country: ctx.country,
      referrer: sourceHost(str(e.referrer, 64)),
      name,
      value: num(e.value),
      detail: e.type === 'error' ? str(e.detail, 500) : null,
    });
  }
  return rows;
}

// Events are written in batches: one INSERT every few seconds instead of one per
// tap. The app runs as a single Node process on Hostinger, so an in-memory buffer
// is safe; at worst a restart loses the last few seconds of counts.
const FLUSH_MS = 10_000;
const FLUSH_AT = 200;
let buffer: Prisma.AnalyticsEventCreateManyInput[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

async function flushBuffer() {
  timer = null;
  const rows = buffer;
  buffer = [];
  if (!rows.length) return;
  try {
    await prisma.analyticsEvent.createMany({ data: rows });
  } catch (err) {
    console.error(`analytics: dropped ${rows.length} events`, err);
  }
}

export function record(rows: Prisma.AnalyticsEventCreateManyInput[]) {
  if (!rows.length) return;
  buffer.push(...rows);
  if (buffer.length >= FLUSH_AT) void flushBuffer();
  else timer ??= setTimeout(() => void flushBuffer(), FLUSH_MS);
}
