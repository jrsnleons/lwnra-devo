import type { Metadata } from 'next';
import DevotionalView from '@/components/reader/DevotionalView';
import { getHomePageData } from '@/lib/queries';
import { getMaintenance } from '@/lib/services/siteStatus';

// An admin's live view of the reader: shows scheduled devotionals before they go
// live, and the site itself while readers see the pause page. Signed-in admins
// only (proxy.ts guards /preview). Rendered on every visit, unlike the reader pages.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Preview · LWNRA Devotionals',
  robots: { index: false, follow: false },
};

export default async function PreviewPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const id = (await params).id?.[0];
  const [data, pause] = await Promise.all([
    getHomePageData(id ? decodeURIComponent(id) : undefined, true),
    getMaintenance(),
  ]);
  return <DevotionalView data={data} paused={pause.on} />;
}
