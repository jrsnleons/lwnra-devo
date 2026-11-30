import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import DevotionalView from '@/components/reader/DevotionalView';
import Maintenance from '@/components/reader/Maintenance';
import { getHomePageData } from '@/lib/queries';
import { getReaderPause } from '@/lib/readerPause';
import { devotionalMetadata, homeMetadata } from '@/lib/devotionalMetadata';

// Each devotional's page is built on its first visit, then served from the CDN
// until a devotional changes (DEVOTIONALS_TAG), the pause flips, or 6 hours pass.
export const revalidate = 21600;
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

  return <DevotionalView data={data} />;
}
