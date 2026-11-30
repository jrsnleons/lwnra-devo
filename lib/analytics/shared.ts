/**
 * First-party analytics: what the browser may send and the server accepts.
 * Shared by the tracker (components/analytics) and /api/collect.
 */

export const EVENT_TYPES = [
  'page_view',
  'read_complete', // scrolled to the end of a devotional
  'audio_start',
  'audio_complete', // listened through the last section
  'share',
  'save',
  'reminder_on',
  'vital', // a Core Web Vital from a real visit
  'error', // an uncaught script error
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const VITAL_NAMES = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const;
export type VitalName = (typeof VITAL_NAMES)[number];

/** One event as the browser sends it. The server adds device, browser, country, day. */
export interface ClientEvent {
  type: EventType;
  path: string;
  devotionalId?: string | null;
  visitor: string;
  returning?: boolean;
  standalone?: boolean;
  referrer?: string | null;
  name?: string | null;
  value?: number | null;
  detail?: string | null;
}

/** Most events one request may carry; the tracker sends in small batches. */
export const MAX_BATCH = 25;

export const isEventType = (v: unknown): v is EventType =>
  typeof v === 'string' && (EVENT_TYPES as readonly string[]).includes(v);

/** The Manila calendar day for a time, e.g. "2026-11-30". */
export const manilaDay = (at: Date | number = Date.now()) =>
  new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
