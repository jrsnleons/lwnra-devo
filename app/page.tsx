import type { Metadata } from 'next';
import DevotionalView from '@/components/reader/DevotionalView';
import Maintenance from '@/components/reader/Maintenance';
import TodayGate from '@/components/reader/TodayGate';
import { manilaToday } from '@/lib/format/manila';
import { getHomePageData } from '@/lib/queries';
import { getReaderPause } from '@/lib/readerPause';
import { homeMetadata } from '@/lib/devotionalMetadata';

// Pre-built and served from the CDN. The server rebuilds it when a devotional is
// published or edited (revalidateTag on DEVOTIONALS_TAG) or the pause flips
// (SITE_STATUS_TAG). `revalidate` is also the CDN's cache time (s-maxage), and
// Hostinger's CDN can't be purged from here, so keep it short: after the sync,
// readers get the new devotional within a minute or two. Rebuilding is cheap:
// the page's data is cached separately (lib/queries.ts, 6 h or until the tag
// is refreshed), so this doesn't query the database.
// Old `/?id=` links are redirected to /d/[id] in next.config.ts.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const pause = await getReaderPause();
  return pause.on ? { ...homeMetadata(), robots: { index: false, follow: false } } : homeMetadata();
}

export default async function HomePage() {
  // Checked before the database, so a paused site renders even while the database is down.
  const pause = await getReaderPause();
  if (pause.on) return <Maintenance message={pause.message} />;

  const data = await getHomePageData();
  const view = <DevotionalView data={data} />;
  const latest = data.currentDevotional;
  if (!latest) return view;

  // Today's devotional, or a "not yet" notice when the newest one is from an earlier day.
  return (
    <TodayGate
      latest={{ id: latest.id, title: latest.title, createdTime: latest.createdTime }}
      serverToday={manilaToday()}
      announcement={data.announcementActive && data.announcementText ? data.announcementText : undefined}
    >
      {view}
    </TodayGate>
  );
}
