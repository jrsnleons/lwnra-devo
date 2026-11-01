import { getObject, putObject } from '@/lib/services/r2Storage';
import { isHardMaintenance, maintenanceMessage } from '@/lib/maintenanceMode';

/**
 * The emergency pause. While it is on, readers see a "back soon" page instead
 * of the devotionals; signed-in admins still see the site, with a banner.
 *
 * Deliberately NOT stored in the database: the pause has to work when the
 * database is down. It lives in one small object in R2 (the audio bucket), and
 * the MAINTENANCE_MODE environment variable can force it on from Vercel.
 */

export const MAX_MESSAGE = 280;

const KEY = 'system/pause.json';
/** Each server instance re-reads the object at most this often. */
const CACHE_MS = 15_000;

export interface Maintenance {
  on: boolean;
  /** Shown to readers under the heading. Empty means the default wording. */
  message: string;
  /** When it was turned on, ISO. */
  since: string | null;
  /** True when the MAINTENANCE_MODE environment variable is holding the site down. */
  forced: boolean;
}

const OFF: Maintenance = { on: false, message: '', since: null, forced: false };

let cache: { value: Maintenance; at: number } | null = null;

async function readStore(): Promise<Maintenance> {
  try {
    const res = await getObject(KEY);
    const body = JSON.parse((await res.Body?.transformToString()) ?? '{}');
    return {
      on: body.on === true,
      message: typeof body.message === 'string' ? body.message : '',
      since: typeof body.since === 'string' ? body.since : null,
      forced: false,
    };
  } catch (err) {
    const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) return OFF;
    throw err;
  }
}

function withEnv(stored: Maintenance): Maintenance {
  if (!isHardMaintenance()) return stored;
  return { on: true, message: maintenanceMessage(), since: stored.since, forced: true };
}

/**
 * Cheap enough for every request. Fails open: if the store can't be reached the
 * last known value is used, and a site that was never paused stays visible.
 */
export async function getMaintenance(fresh = false): Promise<Maintenance> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return withEnv(cache.value);
  try {
    const value = await readStore();
    cache = { value, at: Date.now() };
    return withEnv(value);
  } catch (err) {
    console.error('site-status read', err);
    return withEnv(cache?.value ?? OFF);
  }
}

export async function setMaintenance(on: boolean, message?: string): Promise<Maintenance> {
  const current = await readStore(); // throws if R2 is unreachable, so the admin sees the failure
  const next: Maintenance = {
    on,
    message: message === undefined ? current.message : message.trim().slice(0, MAX_MESSAGE),
    since: on ? (current.on && current.since ? current.since : new Date().toISOString()) : null,
    forced: false,
  };
  const stored = JSON.stringify({ on: next.on, message: next.message, since: next.since });
  await putObject(KEY, Buffer.from(stored), 'application/json');
  cache = { value: next, at: Date.now() };
  return withEnv(next);
}
