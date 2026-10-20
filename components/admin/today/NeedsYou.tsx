import Link from 'next/link';
import { AudioLines, BookOpen, CalendarDays, KeyRound, RefreshCw, TriangleAlert } from 'lucide-react';
import type { AttentionItem } from '@/lib/admin/data';
import { GenerateAudioButton } from '../actions';
import { btn } from '../ui';

const ICONS: Record<AttentionItem['kind'], { icon: React.ReactNode; bad?: boolean }> = {
  token: { icon: <KeyRound size={17} aria-hidden="true" /> },
  'sync-failed': { icon: <RefreshCw size={17} aria-hidden="true" />, bad: true },
  'empty-days': { icon: <CalendarDays size={17} aria-hidden="true" /> },
  'audio-failed': { icon: <AudioLines size={17} aria-hidden="true" />, bad: true },
  'audio-missing': { icon: <BookOpen size={17} aria-hidden="true" /> },
  'verses-missing': { icon: <TriangleAlert size={17} aria-hidden="true" /> },
};

function Action({ item }: { item: AttentionItem }) {
  switch (item.kind) {
    case 'token':
      return <Link href="/admin/system#facebook" className={btn('default', 'sm')}>Renew access</Link>;
    case 'sync-failed':
      return <Link href="/admin/system#sync" className={btn('default', 'sm')}>See why</Link>;
    case 'empty-days':
      return <Link href={`/admin/devotionals/new?date=${item.dayKey}`} className={btn('default', 'sm')}>Write one</Link>;
    case 'audio-failed':
      return <GenerateAudioButton devotionalId={item.devotionalId!} sections={item.sections} label="Try again" />;
    case 'audio-missing':
      return <GenerateAudioButton devotionalId={item.devotionalId!} />;
    case 'verses-missing':
      return <Link href={`/admin/devotionals/${encodeURIComponent(item.devotionalId!)}`} className={btn('default', 'sm')}>Open</Link>;
  }
}

export default function NeedsYou({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-rule bg-surface px-5 py-4 text-[14px] text-ink-2">
        Nothing needs you right now. This week is covered and every service is working.
      </p>
    );
  }
  return (
    <ul className="rounded-lg border border-rule bg-surface">
      {items.map((item, i) => {
        const { icon, bad } = ICONS[item.kind];
        return (
          <li
            key={`${item.kind}-${item.devotionalId ?? i}`}
            className={`flex flex-wrap items-center gap-3.5 px-4 py-4 sm:px-[18px] ${i < items.length - 1 ? 'border-b border-rule' : ''}`}
          >
            <span className={`grid h-8 w-8 flex-none place-items-center rounded-md ${bad ? 'bg-bad-wash text-bad' : 'bg-attn-wash text-attn'}`}>{icon}</span>
            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
              <strong className="font-semibold">{item.title}</strong>
              <span className="text-ink-2">{item.detail}</span>
            </div>
            <Action item={item} />
          </li>
        );
      })}
    </ul>
  );
}
