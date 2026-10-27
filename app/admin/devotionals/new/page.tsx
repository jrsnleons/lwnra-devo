import { getNextOpenDay } from '@/lib/admin/data';
import { manilaToday } from '@/lib/format/manila';
import { getBibleSettings } from '@/lib/services/translationSettings';
import DevotionalEditor from '@/components/admin/editor/DevotionalEditor';

export const metadata = { title: 'New devotional' };

export default async function NewDevotionalPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  const todayKey = manilaToday();
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : await getNextOpenDay();
  const bible = await getBibleSettings();
  return <DevotionalEditor devotional={null} newDay={day} todayKey={todayKey} translationCodes={bible.translations} />;
}
