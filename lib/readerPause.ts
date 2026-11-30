import { unstable_cache } from 'next/cache';
import { getMaintenance, type Maintenance } from '@/lib/services/siteStatus';

/** Tag on the cached pause state. The admin pause switch expires it. */
export const SITE_STATUS_TAG = 'site-status';

/**
 * The emergency pause, as the reader pages see it. Cached and only re-read from
 * R2 when the admin flips the switch (or every 6 hours), so a page view never
 * costs an R2 request. The reader pages are pre-built, so this runs when a page
 * is rebuilt, not on every visit.
 */
export const getReaderPause: () => Promise<Maintenance> = unstable_cache(
  () => getMaintenance(true),
  ['reader-pause'],
  { tags: [SITE_STATUS_TAG], revalidate: 6 * 60 * 60 },
);
