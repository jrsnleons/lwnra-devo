/**
 * Browser side of the first-party analytics. Events wait in a small queue and
 * go to /api/collect in one request every few seconds, or right away when the
 * page is hidden (sendBeacon survives closing the tab).
 *
 * Privacy: no cookies, no IP stored, nothing personal. The visitor id is random
 * and replaced every Manila day, so it counts people per day but can't follow
 * anyone from one day to the next. "Do Not Track" / Global Privacy Control turn
 * tracking off entirely.
 */
import { MAX_BATCH, manilaDay, type ClientEvent, type EventType } from './shared';

const VISITOR_KEY = 'lwnra_a_visitor'; // { day, id }
const FIRST_DAY_KEY = 'lwnra_a_first'; // the first day this browser visited
const FLUSH_MS = 5_000;

const queue: ClientEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

function randomId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/** Today's random visitor id, and whether this browser came on an earlier day. */
function visitor(): { id: string; returning: boolean } {
  const today = manilaDay();
  try {
    let first = localStorage.getItem(FIRST_DAY_KEY);
    if (!first) {
      first = today;
      localStorage.setItem(FIRST_DAY_KEY, today);
    }
    const saved = JSON.parse(localStorage.getItem(VISITOR_KEY) || 'null') as { day: string; id: string } | null;
    if (saved?.day === today && saved.id) return { id: saved.id, returning: first < today };
    const id = randomId();
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ day: today, id }));
    return { id, returning: first < today };
  } catch {
    // Storage blocked (private mode): count the page, not the person.
    return { id: randomId(), returning: false };
  }
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function referrerHost(): string | null {
  try {
    if (!document.referrer) return null;
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host === location.hostname ? null : host;
  } catch {
    return null;
  }
}

/** The devotional on screen, from the reader's `data-devotional-id`. */
function currentDevotionalId(): string | null {
  return document.querySelector<HTMLElement>('[data-devotional-id]')?.dataset.devotionalId ?? null;
}

function send(events: ClientEvent[]) {
  const body = JSON.stringify({ events });
  try {
    if (navigator.sendBeacon?.('/api/collect', new Blob([body], { type: 'application/json' }))) return;
  } catch {
    // fall through to fetch
  }
  fetch('/api/collect', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
}

export function flush() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  while (queue.length) send(queue.splice(0, MAX_BATCH));
}

function listen() {
  if (listening) return;
  listening = true;
  // The last chance to send before the tab goes away or the app is backgrounded.
  addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  addEventListener('pagehide', flush);
}

/**
 * Record something a reader did. Best effort: it never throws and never
 * gets in the way of reading.
 */
export function track(
  type: EventType,
  extra: Partial<Pick<ClientEvent, 'name' | 'value' | 'detail' | 'devotionalId'>> = {},
) {
  try {
    if (typeof window === 'undefined' || optedOut()) return;
    const path = location.pathname;
    if (/^\/(admin|preview|api)(\/|$)/.test(path)) return;
    const v = visitor();
    queue.push({
      type,
      path,
      devotionalId: extra.devotionalId ?? currentDevotionalId(),
      visitor: v.id,
      returning: v.returning,
      standalone: isStandalone(),
      referrer: type === 'page_view' ? referrerHost() : null,
      name: extra.name ?? null,
      value: extra.value ?? null,
      detail: extra.detail ?? null,
    });
    listen();
    if (queue.length >= MAX_BATCH) flush();
    else timer ??= setTimeout(flush, FLUSH_MS);
  } catch {
    // ignore
  }
}
