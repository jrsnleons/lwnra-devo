import { notFound } from 'next/navigation';
import { getEditableDevotional } from '@/lib/admin/data';
import { manilaToday } from '@/lib/format/manila';
import { getBibleSettings } from '@/lib/services/translationSettings';
import DevotionalEditor from '@/components/admin/editor/DevotionalEditor';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getEditableDevotional(decodeURIComponent(id));
  return { title: d ? d.title : 'Devotional' };
}

export default async function EditDevotionalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [devotional, bible] = await Promise.all([getEditableDevotional(decodeURIComponent(id)), getBibleSettings()]);
  if (!devotional) notFound();
  const todayKey = manilaToday();
  // key: remount the form when navigating between devotionals.
  return <DevotionalEditor key={devotional.id + devotional.updatedAt} devotional={devotional} newDay={todayKey} todayKey={todayKey} translationCodes={bible.translations} />;
}
