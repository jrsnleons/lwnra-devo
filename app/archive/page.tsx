import Link from 'next/link';
import type { Metadata } from 'next';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { getArchive, searchDevotionals, type ArchiveEntry } from '@/lib/queries';
import { formatLongDate } from '@/lib/format/date';
import Maintenance from '@/components/reader/Maintenance';
import PausedBanner from '@/components/reader/PausedBanner';
import { readerGate } from '@/lib/readerGate';
import ArchiveMiniCalendar from '@/components/reader/ArchiveMiniCalendar';
import { ArchiveShell, ReadMark, SavedList, StreakNote } from '@/components/reader/ArchiveParts';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; q?: string; tab?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  return {
    title: 'All devotionals',
    description: 'Every daily devotional from Living Word NRA, by date, with search.',
    alternates: { canonical: '/archive' },
    // Search results and the saved list are personal views, not pages to index.
    robots: sp.q || sp.tab ? { index: false, follow: true } : undefined,
  };
}

const TZ = 'Asia/Manila';
/** "2026-10-20": the Manila calendar day of an instant. */
const dayKey = (d: Date | string) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const monthKey = (d: Date | string) => dayKey(d).slice(0, 7);
const monthName = (key: string) =>
  new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const nowKey = () => dayKey(new Date());

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const tabClass = (on: boolean) =>
  `inline-flex h-11 items-center gap-1.5 border-b-2 px-0.5 text-[15px] font-medium no-underline ${on ? 'border-r-ink text-r-ink' : 'border-transparent text-r-ink-2 hover:text-r-ink'}`;

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; q?: string; tab?: string }>;
}) {
  const gate = await readerGate();
  if (gate.blocked) return <Maintenance message={gate.message} />;
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const tab = sp.tab === 'saved' ? 'saved' : 'date';
  const all = await getArchive();
  const results = q ? await searchDevotionals(q) : null;

  // Months that have devotionals, newest first, with counts.
  const months = new Map<string, ArchiveEntry[]>();
  for (const d of all) {
    const k = monthKey(d.createdTime);
    months.set(k, [...(months.get(k) ?? []), d]);
  }
  const monthKeys = [...months.keys()];
  const today = nowKey();
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) && months.has(sp.month) ? sp.month : monthKeys[0] ?? today.slice(0, 7);
  const inMonth = months.get(month) ?? [];
  const byDay = new Map(inMonth.map(d => [Number(dayKey(d.createdTime).slice(8)), d]));
  const [y, m] = month.split('-').map(Number);
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const older = monthKeys[monthKeys.indexOf(month) + 1];
  const newer = monthKeys.indexOf(month) > 0 ? monthKeys[monthKeys.indexOf(month) - 1] : undefined;
  const monthHref = (k: string) => `/archive?month=${k}`;

  // Beside search results (wide screens): the month holding the newest match,
  // unless the reader paged to another, with the matching days marked.
  const searchMonthHref = (k: string) => `/archive?q=${encodeURIComponent(q)}&month=${k}`;
  const hitIds = new Set((results ?? []).map(r => r.id));
  const calMonth =
    sp.month && /^\d{4}-\d{2}$/.test(sp.month) && months.has(sp.month)
      ? sp.month
      : results && results[0] && months.has(monthKey(results[0].createdTime))
        ? monthKey(results[0].createdTime)
        : month;
  const calEntries = months.get(calMonth) ?? [];
  const calIndex = monthKeys.indexOf(calMonth);
  const calOlder = monthKeys[calIndex + 1];
  const calNewer = calIndex > 0 ? monthKeys[calIndex - 1] : undefined;
  const [cy, cm] = calMonth.split('-').map(Number);
  const calDays = calEntries.map(d => ({ day: Number(dayKey(d.createdTime).slice(8)), id: d.id, title: d.title, hit: hitIds.has(d.id) }));

  return (
    <>
    {gate.paused && <PausedBanner />}
    <ArchiveShell>
      <div className="px-5 pb-20 pt-10 md:px-8 md:pt-14">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-7">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-r-serif text-[32px] font-medium leading-tight tracking-[-0.015em] md:text-[36px]">All devotionals</h1>
            <StreakNote count={all.length} />
          </div>

          <form action="/archive" role="search" className="flex flex-col gap-2">
            <label htmlFor="archive-q" className="sr-only">Search devotionals</label>
            <div className="relative">
              <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-r-ink-2" />
              <input
                id="archive-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search by word, verse or book"
                className="h-12 w-full rounded-lg border border-r-rule-2 bg-r-raised pl-11 pr-4 text-[16px] text-r-ink placeholder:text-r-ink-2 focus:border-r-gold focus:outline-none"
              />
            </div>
            {!q && (
              <p className="text-[14px] text-r-ink-2">
                For example:{' '}
                {['peace', 'Psalm', 'Romans'].map((w, i) => (
                  <span key={w}>
                    {i > 0 && ', '}
                    <Link href={`/archive?q=${w}`} className="text-r-gold-ink underline underline-offset-4">{w}</Link>
                  </span>
                ))}
              </p>
            )}
          </form>

          {results ? (
            <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-14">
            <section aria-labelledby="results-h" className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="results-h" className="text-[15px] font-semibold">
                  {results.length === 0 ? `Nothing mentions “${q}”` : `${results.length === 60 ? '60+' : results.length} result${results.length === 1 ? '' : 's'} for “${q}”`}
                </h2>
                <Link href="/archive" className="text-[14px] text-r-gold-ink underline underline-offset-4">Clear search</Link>
              </div>
              {results.length > 0 && (
                <ul className="divide-y divide-r-rule border-y border-r-rule">
                  {results.map(d => (
                    <li key={d.id}>
                      <Link href={`/?id=${encodeURIComponent(d.id)}`} className="flex flex-col gap-0.5 py-3 text-r-ink no-underline hover:underline hover:underline-offset-4">
                        <span className="font-r-serif text-[18px]">{d.title}</span>
                        <span className="text-[14px] text-r-ink-2">{formatLongDate(d.createdTime)}{d.scripture ? ` · ${d.scripture}` : ''}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <aside className="hidden lg:sticky lg:top-28 lg:block">
              <ArchiveMiniCalendar
                label={monthName(calMonth)}
                firstWeekday={new Date(Date.UTC(cy, cm - 1, 1)).getUTCDay()}
                daysInMonth={new Date(Date.UTC(cy, cm, 0)).getUTCDate()}
                days={calDays}
                todayDay={calMonth === today.slice(0, 7) ? Number(today.slice(8)) : null}
                older={calOlder ? { href: searchMonthHref(calOlder), label: monthName(calOlder) } : undefined}
                newer={calNewer ? { href: searchMonthHref(calNewer), label: monthName(calNewer) } : undefined}
                hitCount={calDays.filter(d => d.hit).length}
              />
            </aside>
            </div>
          ) : (
            <>
              <nav aria-label="Browse" className="flex gap-6 border-b border-r-rule">
                <Link href={`/archive${sp.month ? `?month=${month}` : ''}`} className={tabClass(tab === 'date')} aria-current={tab === 'date' ? 'page' : undefined}>By date</Link>
                <Link href="/archive?tab=saved" className={tabClass(tab === 'saved')} aria-current={tab === 'saved' ? 'page' : undefined}>Saved</Link>
              </nav>

              {tab === 'saved' ? (
                <SavedList />
              ) : (
                <div className="flex flex-wrap items-start gap-10">
                  <section aria-labelledby="month-h" className="flex min-w-0 flex-[4_1_600px] flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 id="month-h" className="font-r-serif text-[22px] font-medium">{monthName(month)}</h2>
                      <div className="flex items-center gap-3">
                        <span className="hidden items-center gap-1.5 text-[13px] text-r-ink-2 sm:inline-flex">
                          <ReadMarkLegend /> You read this
                        </span>
                        <div className="flex">
                          {older ? (
                            <Link href={monthHref(older)} aria-label={monthName(older)} className="flex h-11 w-11 items-center justify-center rounded-lg text-r-ink hover:bg-r-wash"><ChevronLeft size={18} aria-hidden="true" /></Link>
                          ) : (
                            <span className="flex h-11 w-11 items-center justify-center text-r-rule-2" aria-hidden="true"><ChevronLeft size={18} /></span>
                          )}
                          {newer ? (
                            <Link href={monthHref(newer)} aria-label={monthName(newer)} className="flex h-11 w-11 items-center justify-center rounded-lg text-r-ink hover:bg-r-wash"><ChevronRight size={18} aria-hidden="true" /></Link>
                          ) : (
                            <span className="flex h-11 w-11 items-center justify-center text-r-rule-2" aria-hidden="true"><ChevronRight size={18} /></span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div aria-hidden="true" className="grid grid-cols-7 pb-2 text-[13px] font-medium text-r-ink-2">
                        {WEEKDAYS.map(w => (
                          <span key={w} className="px-1 text-center md:px-2.5 md:text-left">{w}</span>
                        ))}
                      </div>
                      <ol aria-label={monthName(month)} className="m-0 grid list-none grid-cols-7 border-l border-t border-r-rule p-0">
                        {Array.from({ length: firstWeekday }, (_, i) => (
                          <li key={`b${i}`} aria-hidden="true" className="border-b border-r border-r-rule" />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, i) => {
                          const day = i + 1;
                          const d = byDay.get(day);
                          const key = `${month}-${String(day).padStart(2, '0')}`;
                          const isToday = key === today;
                          const cell = 'min-h-[52px] border-b border-r border-r-rule md:min-h-[112px]';
                          if (!d) {
                            return (
                              <li key={day} className={cell}>
                                <span className={`tnum flex justify-center p-2 text-[13px] md:justify-start md:p-2.5 ${key > today ? 'text-r-rule-2' : 'text-r-ink-2'}`}>
                                  {day}
                                  <span className="sr-only">{key > today ? ', not yet' : ', no devotional'}</span>
                                </span>
                              </li>
                            );
                          }
                          return (
                            <li key={day} className={`${cell} bg-r-raised`}>
                              <Link
                                href={`/?id=${encodeURIComponent(d.id)}`}
                                aria-current={isToday ? 'date' : undefined}
                                className={`r-lift flex h-full flex-col items-center gap-1.5 p-2 text-r-ink no-underline hover:bg-r-wash md:items-stretch md:p-2.5 ${isToday ? 'bg-r-now' : ''}`}
                              >
                                <span className={`tnum flex items-center gap-1 text-[13px] md:justify-between ${isToday ? 'font-semibold text-r-gold-ink' : 'font-medium text-r-ink-2'}`}>
                                  {day}
                                  <ReadMark id={d.id} />
                                </span>
                                <span className="sr-only md:not-sr-only md:line-clamp-3 md:font-r-serif md:text-[14px] md:leading-[1.35]">{d.title}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ol>
                    </div>

                    {/* Phones show day numbers only in the grid; titles follow as a list. */}
                    <ul className="mt-2 divide-y divide-r-rule border-y border-r-rule md:hidden">
                      {inMonth.map(d => (
                        <li key={d.id}>
                          <Link href={`/?id=${encodeURIComponent(d.id)}`} className="flex items-baseline gap-4 py-3 text-r-ink no-underline">
                            <span className="tnum w-8 flex-none text-[14px] text-r-ink-2">{Number(dayKey(d.createdTime).slice(8))}</span>
                            <span className="font-r-serif text-[17px]">{d.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <aside aria-labelledby="months-h" className="hidden flex-[1_1_220px] flex-col gap-2.5 md:flex">
                    <h2 id="months-h" className="text-[15px] font-semibold">Months</h2>
                    <nav aria-label="Months" className="flex flex-col gap-0.5">
                      {monthKeys.map(k => (
                        <Link
                          key={k}
                          href={monthHref(k)}
                          aria-current={k === month ? 'page' : undefined}
                          className={`tnum flex justify-between gap-3 rounded-lg px-2.5 py-2 text-r-ink no-underline hover:bg-r-wash ${k === month ? 'bg-r-seg font-medium' : ''}`}
                        >
                          {monthName(k)} <span className="text-r-ink-2">{months.get(k)!.length}</span>
                        </Link>
                      ))}
                    </nav>
                  </aside>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </ArchiveShell>
    </>
  );
}

function ReadMarkLegend() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--r-gold-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
