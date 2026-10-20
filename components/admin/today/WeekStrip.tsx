import Link from 'next/link';
import { Check, Clock, Plus } from 'lucide-react';
import type { WeekDay } from '@/lib/admin/data';
import { formatDuration } from '@/lib/admin/status';
import { shortWeekday, timeLabel } from '@/lib/admin/format';
import { btn, Tag } from '../ui';

// The week as seven days, set like a church calendar: one column per day,
// today marked in gold, gaps called out so they get filled before the morning.

export default function WeekStrip({ week, todayKey }: { week: WeekDay[]; todayKey: string }) {
  return (
    <ol className="grid grid-cols-1 overflow-hidden rounded-lg border border-rule bg-surface sm:grid-cols-[repeat(auto-fit,minmax(138px,1fr))]">
      {week.map(({ dayKey, devotional: d }, i) => {
        const isToday = dayKey === todayKey;
        const isPast = dayKey < todayKey;
        const dayNum = Number(dayKey.slice(8));
        const last = i === week.length - 1;
        const cell = `flex min-h-[64px] flex-row items-center gap-3.5 border-b border-rule px-4 py-3.5 sm:min-h-[196px] sm:flex-col sm:items-stretch sm:gap-2.5 sm:border-b-0 sm:px-4 sm:pb-[18px] sm:pt-4 ${
          last ? 'border-b-0' : 'sm:border-r'
        } ${isToday ? 'bg-gold-wash shadow-[inset_0_3px_0_var(--color-gold)]' : !d ? 'bg-paper' : ''}`;

        const head = (
          <div
            className={`tnum flex w-10 flex-none flex-col items-center text-[13px] sm:w-auto sm:flex-row sm:justify-between ${
              isToday ? 'font-semibold text-gold-ink' : 'font-medium text-ink-2'
            }`}
          >
            <span>{isToday ? 'Today' : shortWeekday(dayKey)}</span>
            <span className="font-reading text-[19px] font-medium text-ink sm:text-[13px] sm:text-current sm:[font-family:inherit] sm:[font-weight:inherit]">{dayNum}</span>
          </div>
        );

        if (!d) {
          return (
            <li key={dayKey} className={cell} aria-current={isToday ? 'date' : undefined}>
              {head}
              <span className={`flex-1 font-reading text-[15px] italic leading-snug sm:flex-none ${isPast ? 'text-ink-2' : 'text-attn'}`}>
                {isPast ? 'Nothing posted' : 'Nothing scheduled'}
              </span>
              <div className="hidden flex-1 sm:block" />
              {!isPast && (
                <Link href={`/admin/devotionals/new?date=${dayKey}`} className={btn('default', 'sm', 'sm:self-start')}>
                  <Plus size={14} aria-hidden="true" /> Add<span className="sr-only"> a devotional for {shortWeekday(dayKey)} {dayNum}</span>
                </Link>
              )}
            </li>
          );
        }

        const time = timeLabel(d.publishAt ?? d.createdTime);
        const noAudio = d.audio === 'none' || d.audio === 'failed';
        const meta = d.audio === 'ready' || d.audio === 'partial'
          ? `${time} · Audio ${formatDuration(d.audioSeconds)}`
          : d.audio === 'generating' ? `${time} · Audio generating` : `${time} · No audio yet`;

        return (
          <li key={dayKey} className={cell} aria-current={isToday ? 'date' : undefined}>
            {head}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none sm:gap-2.5">
              <Link href={`/admin/devotionals/${encodeURIComponent(d.id)}`} className="font-reading text-[15px] leading-snug text-ink no-underline hover:underline">
                {d.title}
              </Link>
              <span className="hidden text-[13px] text-ink-2 sm:block">{d.scripture}</span>
              <div className="flex flex-wrap items-center gap-2 sm:hidden">
                <StateTag state={d.state} />
                <span className={`tnum text-[13px] ${noAudio && !isPast ? 'font-medium text-attn' : 'text-ink-2'}`}>{meta}</span>
              </div>
            </div>
            <div className="hidden flex-1 sm:block" />
            <div className="hidden flex-col gap-2 sm:flex">
              <span className="self-start"><StateTag state={d.state} /></span>
              <span className={`tnum text-[13px] ${noAudio && !isPast ? 'font-medium text-attn' : 'text-ink-2'}`}>{meta}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StateTag({ state }: { state: 'published' | 'scheduled' }) {
  return state === 'published' ? (
    <Tag tone="ok" icon={<Check size={13} strokeWidth={2.25} aria-hidden="true" />}>Published</Tag>
  ) : (
    <Tag tone="outline" icon={<Clock size={13} aria-hidden="true" />}>Scheduled</Tag>
  );
}
