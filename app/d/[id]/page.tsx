import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import DevotionalView from '@/components/reader/DevotionalView';
import Maintenance from '@/components/reader/Maintenance';
import { getHomePageData } from '@/lib/queries';
import { getReaderPause } from '@/lib/readerPause';
import { devotionalMetadata, homeMetadata } from '@/lib/devotionalMetadata';

// Each devotional's page is built on its first visit, then served from the CDN.
// Short `revalidate` = short CDN cache time, so edits and the pause show within a
// minute or two; rebuilding reads cached data, not the database (see app/page.tsx).
export const revalidate = 60;
export const dynamicParams = true;

export function generateStaticParams(): { id: string }[] {
  return [];
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const pause = await getReaderPause();
  if (pause.on) return { ...homeMetadata(), robots: { index: false, follow: false } };
  const d = (await getHomePageData(decodeURIComponent(id)).catch(() => null))?.currentDevotional;
  return d ? devotionalMetadata(d) : homeMetadata();
}

export default async function DevotionalPage({ params }: PageProps) {
  const pause = await getReaderPause();
  if (pause.on) return <Maintenance message={pause.message} />;

  const id = decodeURIComponent((await params).id);
  const data = await getHomePageData(id);
  // Unknown, removed or not-yet-live devotionals fall back to today's.
  if (data.currentDevotional && data.currentDevotional.id !== id) redirect('/');

  return <DevotionalView data={data} linkToToday />;
}
