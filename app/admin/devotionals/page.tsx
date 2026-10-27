import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { getDevotionalsPage, type ListFilter } from '@/lib/admin/data';
import { formatDuration } from '@/lib/admin/status';
import { monthDay, shortWeekday } from '@/lib/admin/format';
import { btn, EmptyState, PageHeader, Tag, field } from '@/components/admin/ui';
import { StateTag } from '@/components/admin/today/WeekStrip';

export const metadata = { title: 'Devotionals' };

const FILTERS: { id: ListFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'attention', label: 'Needs attention' },
];

function href(params: { q?: string; filter?: ListFilter; page?: number }) {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.filter && params.filter !== 'all') sp.set('filter', params.filter);
  if (params.page && params.page > 1) sp.set('page', String(params.page));
  const s = sp.toString();
  return `/admin/devotionals${s ? `?${s}` : ''}`;
}

export default async function DevotionalsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; page?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? '').slice(0, 100);
  const filter: ListFilter = sp.filter === 'scheduled' || sp.filter === 'attention' ? sp.filter : 'all';
  const page = Number(sp.page) || 1;
  const data = await getDevotionalsPage({ q, filter, page });

  return (
    <div className="flex flex-col gap-7">
      <PageHeader title="Devotionals" description="Every devotional, newest first. Open one to edit it, schedule it or manage its audio.">
        <Link href="/admin/devotionals/new" className={btn('primary')}>
          <Plus size={16} aria-hidden="true" /> New devotional
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Filter" className="flex flex-wrap gap-1 rounded-lg border border-rule bg-surface p-1">
          {FILTERS.map(f => {
            const on = f.id === filter;
            return (
              <Link
                key={f.id}
                href={href({ q, filter: f.id })}
                aria-current={on ? 'page' : undefined}
                className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-[14px] font-medium no-underline ${
                  on ? 'bg-ink text-[#fbf8f2]' : 'text-ink-2 hover:bg-paper hover:text-ink'
                }`}
              >
                {f.label}
                <span className={`tnum ${on ? 'text-[#d9cfbf]' : 'text-ink-2'}`}>{data.counts[f.id]}</span>
              </Link>
            );
          })}
        </nav>

        <form action="/admin/devotionals" role="search" className="relative ml-auto min-w-[240px] flex-[1_1_280px] sm:max-w-[380px]">
          {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
          <label htmlFor="dev-search" className="sr-only">Search devotionals</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            id="dev-search"
            name="q"
            type="search"
            defaultValue={q}
            autoFocus={sp.search === '1'}
            placeholder="Search by title or passage"
            className={`${field} h-10 pl-9`}
          />
        </form>
      </div>

      {data.rows.length === 0 ? (
        <EmptyState title={q ? `Nothing matches “${q}”` : filter === 'scheduled' ? 'Nothing is scheduled' : filter === 'attention' ? 'Nothing needs attention' : 'No devotionals yet'}>
          {q ? (
            <Link href={href({ filter })} className="text-gold-ink">Clear the search</Link>
          ) : filter === 'scheduled' ? (
            'Open a devotional and set it to go live later, or write a new one for an empty day.'
          ) : filter === 'attention' ? (
            'Every devotional has its translations and audio.'
          ) : (
            'The nightly sync adds them from Facebook, or you can write one.'
          )}
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-lg border border-rule bg-surface">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Devotionals, {data.total} total</caption>
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-rule text-[13px] text-ink-2">
                <th scope="col" className="w-[130px] px-4 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Devotional</th>
                <th scope="col" className="w-[130px] px-4 py-2.5 font-medium">Status</th>
                <th scope="col" className="w-[150px] px-4 py-2.5 font-medium">Verses</th>
                <th scope="col" className="w-[150px] px-4 py-2.5 font-medium">Audio</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map(d => (
                <tr key={d.id} className="group relative flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-rule px-4 py-3 last:border-b-0 hover:bg-[#faf7f1] md:table-row md:p-0">
                  <td className="tnum order-1 w-full text-[13px] text-ink-2 md:w-auto md:px-4 md:py-3 md:text-[14px] md:text-ink">
                    <span className="md:hidden">{shortWeekday(d.dayKey)}, </span>
                    {monthDay(d.dayKey)}
                    <span className="hidden text-ink-2 md:inline"> · {shortWeekday(d.dayKey)}</span>
                  </td>
                  <td className="order-2 w-full md:w-auto md:px-4 md:py-3">
                    <Link
                      href={`/admin/devotionals/${encodeURIComponent(d.id)}`}
                      className="font-reading text-[16px] text-ink no-underline after:absolute after:inset-0 group-hover:underline"
                    >
                      {d.title}
                    </Link>
                    <div className="text-[13px] text-ink-2">{d.scripture}</div>
                  </td>
                  <td className="order-3 md:px-4 md:py-3"><StateTag state={d.state} /></td>
                  <td className="order-4 text-[14px] md:px-4 md:py-3">
                    {d.missing.length === 0 ? (
                      <span className="text-ink-2">{data.translations.join(', ')}</span>
                    ) : (
                      <span className="font-medium text-attn">{d.missing.join(', ')} missing</span>
                    )}
                  </td>
                  <td className="order-5 text-[14px] md:px-4 md:py-3">
                    <AudioCell d={d} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {data.pageCount > 1 && (
            <nav aria-label="Pages" className="tnum flex items-center justify-between gap-3 border-t border-rule px-4 py-3 text-[14px] text-ink-2">
              <span>
                {(data.page - 1) * 25 + 1}–{Math.min(data.page * 25, data.total)} of {data.total}
              </span>
              <div className="flex gap-2">
                {data.page > 1 ? (
                  <Link href={href({ q, filter, page: data.page - 1 })} className={btn('default', 'sm')}>
                    <ChevronLeft size={15} aria-hidden="true" /> Newer
                  </Link>
                ) : null}
                {data.page < data.pageCount ? (
                  <Link href={href({ q, filter, page: data.page + 1 })} className={btn('default', 'sm')}>
                    Older <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

function AudioCell({ d }: { d: Awaited<ReturnType<typeof getDevotionalsPage>>['rows'][number] }) {
  switch (d.audio) {
    case 'ready':
      return <span className="tnum text-ink-2">Ready · {formatDuration(d.audioSeconds)}</span>;
    case 'partial':
      return <Tag tone="attn">{d.audioReadySections} of {d.audioTotalSections} parts</Tag>;
    case 'failed':
      return <Tag tone="bad">Failed</Tag>;
    case 'generating':
      return <span className="text-ink-2">Generating…</span>;
    default:
      return <span className={d.state === 'scheduled' ? 'font-medium text-attn' : 'text-ink-2'}>No audio</span>;
  }
}
