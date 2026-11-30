import type { Metadata } from 'next';
import DevotionalView from '@/components/reader/DevotionalView';
import Maintenance from '@/components/reader/Maintenance';
import { getHomePageData } from '@/lib/queries';
import { getReaderPause } from '@/lib/readerPause';
import { homeMetadata } from '@/lib/devotionalMetadata';

// Pre-built and served from the CDN. Rebuilt when a devotional is published or
// edited (revalidateTag on DEVOTIONALS_TAG), when the pause is flipped
// (SITE_STATUS_TAG), and at most every 6 hours so scheduled devotionals go live.
// Old `/?id=` links are redirected to /d/[id] in next.config.ts.
export const revalidate = 21600;

export async function generateMetadata(): Promise<Metadata> {
  const pause = await getReaderPause();
  return pause.on ? { ...homeMetadata(), robots: { index: false, follow: false } } : homeMetadata();
}

export default async function HomePage() {
  // Checked before the database, so a paused site renders even while the database is down.
  const pause = await getReaderPause();
  if (pause.on) return <Maintenance message={pause.message} />;

  return <DevotionalView data={await getHomePageData()} />;
}
