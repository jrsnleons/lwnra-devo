import { unstable_cache, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/db';

/**
 * The emergency pause. While it is on, readers see a "back soon" page instead
 * of the devotionals; signed-in admins still see the site, with a banner.
 * Stored in SystemMeta so turning it on needs no deploy.
 */

export const SITE_STATUS_TAG = 'site-status';

const KEYS = { on: 'MAINTENANCE_MODE', message: 'MAINTENANCE_MESSAGE', since: 'MAINTENANCE_SINCE' } as const;
export const MAX_MESSAGE = 280;

export interface Maintenance {
  on: boolean;
  /** Shown to readers under the heading. Empty means the default wording. */
  message: string;
  /** When it was turned on, ISO. */
  since: string | null;
}

async function read(): Promise<Maintenance> {
  const rows = await prisma.systemMeta.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const get = (k: string) => rows.find(r => r.key === k)?.value ?? '';
  return { on: get(KEYS.on) === 'true', message: get(KEYS.message), since: get(KEYS.since) || null };
}

const readCached = unstable_cache(read, ['maintenance'], { tags: [SITE_STATUS_TAG], revalidate: 6 * 60 * 60 });

/** Cheap enough for every page view. Fails open: a database hiccup never hides the site. */
export async function getMaintenance(fresh = false): Promise<Maintenance> {
  try {
    return await (fresh ? read() : readCached());
  } catch {
    return { on: false, message: '', since: null };
  }
}

export async function setMaintenance(on: boolean, message?: string): Promise<Maintenance> {
  const writes: { key: string; value: string }[] = [{ key: KEYS.on, value: String(on) }];
  if (message !== undefined) writes.push({ key: KEYS.message, value: message.trim().slice(0, MAX_MESSAGE) });
  if (on) {
    const current = await read();
    if (!current.on) writes.push({ key: KEYS.since, value: new Date().toISOString() });
  }
  await prisma.$transaction(
    writes.map(w => prisma.systemMeta.upsert({ where: { key: w.key }, update: { value: w.value }, create: w }))
  );
  // Expire at once: an emergency switch can't wait for a background refresh.
  revalidateTag(SITE_STATUS_TAG, { expire: 0 });
  return read();
}
