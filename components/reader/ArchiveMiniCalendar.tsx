import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { devotionalPath } from '@/lib/links';

export interface MiniDay {
  day: number;
  id: string;
  title: string;
  /** The day's devotional matches the search. */
  hit: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * A compact month beside the search results: the days that have a devotional
 * are links, and the ones the search found are filled in gold.
 */
export default function ArchiveMiniCalendar({
  label,
  firstWeekday,
  daysInMonth,
  days,
  todayDay,
  older,
  newer,
  hitCount,
}: {
  label: string;
  firstWeekday: number;
  daysInMonth: number;
  days: MiniDay[];
  /** The day of the month that is today, when this month is the current one. */
  todayDay: number | null;
  older?: { href: string; label: string };
  newer?: { href: string; label: string };
  hitCount: number;
}) {
  const byDay = new Map(days.map(d => [d.day, d]));
  const step = 'flex h-11 w-11 items-center justify-center rounded-lg text-r-ink hover:bg-r-wash';
  return (
    <section aria-labelledby="mini-month-h" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="mini-month-h" className="font-r-serif text-[20px] font-medium">{label}</h2>
        <div className="-mr-2 flex">
          {older ? (
            <Link href={older.href} aria-label={older.label} className={step}><ChevronLeft size={18} aria-hidden="true" /></Link>
          ) : (
            <span className="flex h-11 w-11 items-center justify-center text-r-line-2" aria-hidden="true"><ChevronLeft size={18} /></span>
          )}
          {newer ? (
            <Link href={newer.href} aria-label={newer.label} className={step}><ChevronRight size={18} aria-hidden="true" /></Link>
          ) : (
            <span className="flex h-11 w-11 items-center justify-center text-r-line-2" aria-hidden="true"><ChevronRight size={18} /></span>
          )}
        </div>
      </div>
      <div>
        <div aria-hidden="true" className="grid grid-cols-7 pb-1 text-center text-[13px] font-medium text-r-ink-2">
          {WEEKDAYS.map((w, i) => <span key={i}>{w}</span>)}
        </div>
        <ol aria-label={label} className="m-0 grid list-none grid-cols-7 gap-y-1 p-0">
          {Array.from({ length: firstWeekday }, (_, i) => <li key={`b${i}`} aria-hidden="true" />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const d = byDay.get(day);
            const today = day === todayDay;
            const base = 'tnum mx-auto flex h-10 w-10 items-center justify-center rounded-lg text-[15px]';
            return (
              <li key={day}>
                {d ? (
                  <Link
                    href={devotionalPath(d.id)}
                    title={d.title}
                    aria-current={today ? 'date' : undefined}
                    className={`${base} no-underline ${d.hit ? 'bg-r-gold font-semibold text-r-on-gold' : 'bg-r-wash text-r-ink hover:bg-r-seg'} ${today ? 'ring-2 ring-r-ink ring-offset-2 ring-offset-r-bg' : ''}`}
                  >
                    {day}
                    <span className="sr-only">{d.hit ? `, matches: ${d.title}` : `, ${d.title}`}</span>
                  </Link>
                ) : (
                  <span className={`${base} text-r-line-2`}>{day}</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="text-[14px] text-r-ink-2">
        {hitCount === 0 ? 'No matches this month.' : `${hitCount} match${hitCount === 1 ? '' : 'es'} this month.`}
      </p>
    </section>
  );
}
