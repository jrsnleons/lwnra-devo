import Link from 'next/link';
import { getAnalytics, type Breakdown, type VitalSummary } from '@/lib/analytics/report';
import { stamp } from '@/lib/admin/format';
import { EmptyState, PageHeader, Panel, SectionTitle, Tag } from '@/components/admin/ui';

export const metadata = { title: 'Analytics' };

const RANGES = [7, 30, 90, 365] as const;
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');
const share = (x: number) => `${Math.round(x * 100)}%`;

const VITAL_INFO: Record<string, { label: string; unit: 'ms' | 'cls'; what: string }> = {
  LCP: { label: 'Largest paint', unit: 'ms', what: 'when the main text appears' },
  INP: { label: 'Responsiveness', unit: 'ms', what: 'delay after a tap' },
  CLS: { label: 'Layout shift', unit: 'cls', what: 'how much the page jumps while loading' },
  FCP: { label: 'First paint', unit: 'ms', what: 'when anything first appears' },
  TTFB: { label: 'Server response', unit: 'ms', what: 'time to the first byte from Hostinger' },
};
const RATING: Record<VitalSummary['rating'], { tone: 'ok' | 'attn' | 'bad'; text: string }> = {
  good: { tone: 'ok', text: 'Good' },
  'needs-improvement': { tone: 'attn', text: 'Could be faster' },
  poor: { tone: 'bad', text: 'Slow' },
};
const vitalValue = (v: VitalSummary) =>
  VITAL_INFO[v.name]?.unit === 'cls' ? (v.p75 / 1000).toFixed(2) : v.p75 >= 1000 ? `${(v.p75 / 1000).toFixed(1)} s` : `${Math.round(v.p75)} ms`;

const regionName = (code: string) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
};

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Panel className="flex flex-col gap-1 px-4 py-4">
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="text-[24px] font-medium leading-tight">{value}</dd>
      {note && <dd className="text-[13px] text-ink-2">{note}</dd>}
    </Panel>
  );
}

function BarList({ title, rows, format = (s: string) => s }: { title: string; rows: Breakdown[]; format?: (s: string) => string }) {
  const total = rows.reduce((t, r) => t + r.visitors, 0);
  return (
    <Panel className="flex min-w-0 flex-1 basis-[240px] flex-col gap-3 p-5">
      <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-[13px] text-ink-2">No data yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {rows.map(r => (
            <li key={r.name} className="grid grid-cols-[minmax(0,130px)_1fr_auto] items-center gap-3 text-[13px]">
              <span className="truncate text-ink">{format(r.name)}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-[#ebe4d8]" aria-hidden="true">
                <span className="block h-full rounded-full bg-gold-ink" style={{ width: `${(r.visitors / total) * 100}%` }} />
              </span>
              <span className="tnum text-ink-2">{r.visitors.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const asked = Number((await searchParams).days);
  const days = (RANGES as readonly number[]).includes(asked) ? asked : 30;
  const a = await getAnalytics(days);
  const e = a.engagement;
  const peak = Math.max(1, ...a.daily.map(d => d.visitors));
  const ranges = (
    <nav aria-label="Time range" className="flex gap-1">
      {RANGES.map(r => (
        <Link
          key={r}
          href={`/admin/analytics?days=${r}`}
          aria-current={r === days ? 'page' : undefined}
          className={`rounded-md px-2.5 py-1 text-[13px] no-underline ${r === days ? 'bg-ink text-[#fbf8f2]' : 'text-ink-2 hover:bg-neutral-wash'}`}
        >
          {r === 365 ? '1 year' : `${r} days`}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex flex-col gap-9">
      <PageHeader
        title="Analytics"
        description="How people find, read and listen to the devotionals, how fast the site is on their phones, and what breaks. Counted by the site itself: no cookies, no IP addresses, and a visitor id that resets every day."
      >
        {ranges}
      </PageHeader>

      {a.visitors === 0 ? (
        <EmptyState title="No visits recorded yet">Numbers appear here as readers open the site.</EmptyState>
      ) : (
        <>
          <section aria-labelledby="overview-h" className="flex flex-col gap-3.5">
            <SectionTitle id="overview-h">Visitors</SectionTitle>
            <dl className="tnum m-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Visitors" value={a.visitors.toLocaleString()} note={`people per day, added up over ${days} days`} />
              <Stat label="Page views" value={a.pageviews.toLocaleString()} />
              <Stat label="Came back" value={share(a.returningShare)} note="had visited on an earlier day" />
              <Stat label="Installed app" value={share(a.installedShare)} note="opened from the Home Screen" />
            </dl>
            <Panel className="flex flex-col gap-2 p-5">
              <p className="text-[13px] text-ink-2">Visitors each day</p>
              <div className="flex h-28 items-end gap-[2px]" role="img" aria-label={`Visitors each day over the last ${days} days, peak ${peak}`}>
                {a.daily.map(d => (
                  <span
                    key={d.day}
                    title={`${d.day}: ${d.visitors} visitors, ${d.pageviews} page views`}
                    className="min-w-0 flex-1 rounded-t-sm bg-gold-ink/80"
                    style={{ height: `${Math.max(2, (d.visitors / peak) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="tnum flex justify-between text-[12px] text-ink-2" aria-hidden="true">
                <span>{a.daily[0]?.day}</span>
                <span>{a.daily[a.daily.length - 1]?.day}</span>
              </div>
            </Panel>
          </section>

          <section aria-labelledby="engage-h" className="flex flex-col gap-3.5">
            <SectionTitle id="engage-h">Reading and listening</SectionTitle>
            <dl className="tnum m-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Opened a devotional" value={e.readers.toLocaleString()} />
              <Stat
                label="Read to the end"
                value={pct(e.finished, e.readers)}
                note={e.medianReadSeconds != null ? `typical time ${Math.round(e.medianReadSeconds / 60)} min` : undefined}
              />
              <Stat label="Pressed Listen" value={pct(e.listeners, e.readers)} note={`${e.listeners.toLocaleString()} people`} />
              <Stat label="Listened to the end" value={pct(e.listenedThrough, e.listeners)} note="of those who pressed Listen" />
              <Stat label="Shares" value={e.shares.toLocaleString()} />
              <Stat label="Saves" value={e.saves.toLocaleString()} />
              <Stat label="Turned on reminders" value={e.reminders.toLocaleString()} />
            </dl>
            {a.topDevotionals.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
                <table className="tnum w-full min-w-[520px] border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-rule text-[13px] text-ink-2">
                      <th scope="col" className="px-4 py-2.5 font-medium">Most read</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">Readers</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">Finished</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">Listened</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.topDevotionals.map(t => (
                      <tr key={t.id} className="border-b border-rule last:border-b-0">
                        <td className="px-4 py-2.5">
                          <Link href={`/admin/devotionals/${t.id}`} className="text-ink underline-offset-2 hover:underline">{t.title}</Link>
                        </td>
                        <td className="px-4 py-2.5 text-right">{t.readers}</td>
                        <td className="px-4 py-2.5 text-right">{pct(t.finished, t.readers)}</td>
                        <td className="px-4 py-2.5 text-right">{pct(t.listeners, t.readers)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="where-h" className="flex flex-col gap-3.5">
            <SectionTitle id="where-h">Where they come from and what they use</SectionTitle>
            <div className="flex flex-wrap gap-3">
              <BarList title="Came from" rows={a.sources} />
              <BarList title="Country" rows={a.countries} format={regionName} />
              <BarList title="Device" rows={a.devices} format={s => s[0].toUpperCase() + s.slice(1)} />
              <BarList title="Browser" rows={a.browsers} />
              <BarList title="System" rows={a.systems} />
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="speed-h" className="flex flex-col gap-3.5">
        <SectionTitle id="speed-h">Speed on readers’ phones</SectionTitle>
        <p className="text-[13px] text-ink-2">
          The 75th percentile from real visits: three in four visits were at least this fast. These are the numbers Google uses to judge a site.
        </p>
        {a.vitals.length === 0 ? (
          <EmptyState title="No speed data yet">It fills in as people visit.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
            <table className="tnum w-full min-w-[520px] border-collapse text-left text-[14px]">
              <tbody>
                {a.vitals.map(v => (
                  <tr key={v.name} className="border-b border-rule last:border-b-0">
                    <td className="px-4 py-2.5">
                      <span className="text-ink">{VITAL_INFO[v.name]?.label ?? v.name}</span>{' '}
                      <span className="text-[13px] text-ink-2">({v.name}, {VITAL_INFO[v.name]?.what})</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{vitalValue(v)}</td>
                    <td className="px-4 py-2.5"><Tag tone={RATING[v.rating].tone}>{RATING[v.rating].text}</Tag></td>
                    <td className="px-4 py-2.5 text-right text-[13px] text-ink-2">{v.samples.toLocaleString()} visits</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="errors-h" className="flex flex-col gap-3.5">
        <SectionTitle id="errors-h">Errors readers hit</SectionTitle>
        {a.errors.length === 0 ? (
          <EmptyState title="No errors recorded">Script errors on readers’ devices show up here.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
            <table className="tnum w-full min-w-[520px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-rule text-[13px] text-ink-2">
                  <th scope="col" className="px-4 py-2.5 font-medium">Error</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Times</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {a.errors.map(err => (
                  <tr key={err.detail} className="border-b border-rule align-top last:border-b-0">
                    <td className="break-words px-4 py-2.5 font-mono text-[13px]">{err.detail}</td>
                    <td className="px-4 py-2.5 text-right">{err.count}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-ink-2">{stamp(err.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
