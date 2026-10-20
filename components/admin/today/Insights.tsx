"use client";

import React, { useMemo, useRef, useState } from 'react';
import type { Insights as Data, SyncDay, SyncDayState } from '@/lib/admin/insights';
import type { Visits } from '@/lib/services/vercelAnalytics';
import { plural } from '@/lib/admin/format';
import { Panel } from '../ui';

const fullDay = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortDay = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthOf = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });

const SYNC_STYLE: Record<Exclude<SyncDayState, 'future'>, { fill: string; label: string }> = {
  new: { fill: 'var(--color-ok)', label: 'Added a devotional' },
  quiet: { fill: '#a8cdb4', label: 'Ran, nothing new' },
  failed: { fill: 'var(--color-bad)', label: 'Failed' },
  none: { fill: '#e6dfd3', label: 'Didn’t run' },
};

function describeSync(d: SyncDay): string {
  if (d.state === 'none') return `${fullDay(d.day)}: the sync didn’t run`;
  if (d.state === 'failed') return `${fullDay(d.day)}: failed${d.runs > 1 ? ` (${d.runs} tries)` : ''}`;
  const extra = d.failed > 0 ? `, after ${plural(d.failed, 'failed try', 'failed tries')}` : '';
  return `${fullDay(d.day)}: ${d.posts > 0 ? plural(d.posts, 'new devotional') : 'ran, nothing new'}${extra}`;
}

/** The next round number at or above n (124 → 150), so the axis reads cleanly. */
function niceCeil(n: number): number {
  if (n <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(n));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => s * mag >= n)!;
  return step * mag;
}

/** A hover and focus tooltip that follows whichever mark has a data-tip. */
function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number; w: number } | null>(null);
  const show = (e: React.PointerEvent | React.FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!el || !box.current) return setTip(null);
    const a = box.current.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    setTip({ text: el.dataset.tip!, x: b.left - a.left + b.width / 2, y: b.top - a.top, w: a.width });
  };
  const layer = tip && (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-[13px] text-[#fbf8f2] shadow-[0_4px_14px_rgba(43,38,32,0.18)]"
      style={{ left: Math.max(70, Math.min(tip.x, tip.w - 70)), top: tip.y }}
    >
      {tip.text}
    </div>
  );
  return { box, layer, handlers: { onPointerOver: show, onPointerLeave: () => setTip(null), onFocus: show, onBlur: () => setTip(null) } };
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="tnum font-reading text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.01em] text-ink">{value}</dd>
      {note && <dd className="text-[13px] text-ink-2">{note}</dd>}
    </div>
  );
}

interface Bar {
  day: string;
  value: number;
  tip: string;
}

function DayBars({ bars, label, lastLabel = 'Today' }: { bars: Bar[]; label: string; lastLabel?: string }) {
  const { box, layer, handlers } = useTip();
  const top = niceCeil(Math.max(...bars.map(b => b.value), 1));
  return (
    <div className="flex flex-col gap-2">
      <div ref={box} className="relative" {...handlers}>
        <div className="flex h-[132px] gap-2">
          <div className="tnum flex flex-col justify-between pb-0 text-right text-[12px] leading-none text-ink-2" aria-hidden="true">
            <span>{top}</span><span>{top / 2}</span><span>0</span>
          </div>
          <div className="relative flex-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-rule" aria-hidden="true" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-rule" aria-hidden="true" />
            <ul className="absolute inset-0 m-0 flex list-none items-end gap-[2px] border-b border-rule-2 p-0" aria-label={label}>
              {bars.map((b, i) => (
                <li key={b.day} tabIndex={0} data-tip={b.tip} aria-label={b.tip} className="group flex h-full flex-1 items-end outline-none">
                  <span
                    className="a-grow block w-full rounded-t-[3px] bg-gold-ink transition-opacity group-hover:opacity-80 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-gold-ink"
                    style={{ height: b.value ? `${Math.max(3, (b.value / top) * 100)}%` : '0', animationDelay: `${i * 14}ms` }}
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
        {layer}
      </div>
      <div className="tnum flex justify-between pl-7 text-[12px] text-ink-2" aria-hidden="true">
        <span>{shortDay(bars[0].day)}</span>
        <span>{shortDay(bars[Math.floor(bars.length / 2)].day)}</span>
        <span>{lastLabel}</span>
      </div>
    </div>
  );
}

const ANALYTICS_URL = 'https://vercel.com/jjleo/lwnra-devo/analytics';
const regionName = (code: string) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
};

function VisitorsPanel({ visits }: { visits: Visits | null }) {
  if (!visits) {
    return (
      <Panel className="flex flex-col gap-3 p-5">
        <h3 className="text-[15px] font-semibold text-ink">Visitors</h3>
        <p className="text-[14px] text-ink-2">
          Vercel’s visitor numbers, countries and devices can show here too. Create a token at{' '}
          <a href="https://vercel.com/account/settings/tokens" target="_blank" rel="noopener noreferrer" className="text-gold-ink underline underline-offset-2">Vercel › Account › Tokens</a>{' '}
          with access to the jjleo team, add it to the project as <code className="rounded bg-paper px-1 font-mono text-[13px]">VERCEL_ANALYTICS_TOKEN</code>, and redeploy.
        </p>
        <p className="text-[13px] text-ink-2">
          Until then they are in <a href={ANALYTICS_URL} target="_blank" rel="noopener noreferrer" className="text-gold-ink underline underline-offset-2">Vercel Analytics</a>.
        </p>
      </Panel>
    );
  }
  const last7 = visits.daily.slice(-7);
  const visitors = last7.reduce((n, d) => n + d.visitors, 0);
  const views = last7.reduce((n, d) => n + d.pageviews, 0);
  const deviceTotal = visits.devices.reduce((n, d) => n + d.visitors, 0);
  const phones = visits.devices.find(d => d.name === 'mobile')?.visitors ?? 0;
  const countryTotal = visits.countries.reduce((n, c) => n + c.visitors, 0);
  return (
    <Panel className="flex flex-col gap-5 p-5">
      <div className="flex flex-col gap-1">
        <h3 className="text-[15px] font-semibold text-ink">Visitors</h3>
        <p className="text-[13px] text-ink-2">Everyone who opened the site, from Vercel Analytics. Vercel counts days in UTC.</p>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-4">
        <Stat label="Visitors" value={visitors.toLocaleString()} note="last 7 days" />
        <Stat label="Page views" value={views.toLocaleString()} note="last 7 days" />
        <Stat label="On phones" value={deviceTotal ? `${Math.round((phones / deviceTotal) * 100)}%` : '–'} note="last 30 days" />
      </dl>
      <DayBars
        label="Visitors each day"
        bars={visits.daily.map(d => ({ day: d.day, value: d.visitors, tip: `${fullDay(d.day)}: ${plural(d.visitors, 'visitor')}, ${plural(d.pageviews, 'page view')}` }))}
      />
      {visits.countries.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-medium text-ink-2">Where they read from, last 30 days</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {visits.countries.map(c => (
              <li key={c.name} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-[13px]">
                <span className="truncate text-ink">{regionName(c.name)}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[#ebe4d8]" aria-hidden="true">
                  <span className="block h-full rounded-full bg-gold-ink" style={{ width: `${(c.visitors / countryTotal) * 100}%` }} />
                </span>
                <span className="tnum text-ink-2">{c.visitors.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <a href={ANALYTICS_URL} target="_blank" rel="noopener noreferrer" className="text-[13px] text-gold-ink underline underline-offset-2">More in Vercel Analytics</a>
    </Panel>
  );
}

function SyncHeatmap({ weeks, todayKey }: { weeks: SyncDay[][]; todayKey: string }) {
  const { box, layer, handlers } = useTip();
  // A month name above the first week that starts in it.
  // Skips a label that would crowd the next one, like a lone week of April.
  const starts = weeks.map((w, i) => (i === 0 || monthOf(w[0].day) !== monthOf(weeks[i - 1][0].day) ? i : -1)).filter(i => i >= 0);
  const months = weeks.map((w, i) => {
    const at = starts.indexOf(i);
    return at >= 0 && (starts[at + 1] ?? Infinity) - i >= 3 ? monthOf(w[0].day) : '';
  });
  return (
    <div className="flex max-w-[720px] flex-col gap-3">
      <div ref={box} className="relative" {...handlers}>
        <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
          <span />
          <div className="grid text-[12px] text-ink-2" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }} aria-hidden="true">
            {months.map((m, i) => <span key={i} className="overflow-visible whitespace-nowrap">{m}</span>)}
          </div>
          <div className="grid grid-rows-7 gap-[3px] text-[12px] leading-none text-ink-2" aria-hidden="true">
            {['Mon', '', 'Wed', '', 'Fri', '', ''].map((d, i) => <span key={i} className="flex items-center">{d}</span>)}
          </div>
          <div
            role="img"
            aria-label="Nightly sync results by day for the last six months. The table below has the same information."
            className="grid grid-flow-col grid-rows-7 gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
          >
            {weeks.flat().map((d, i) =>
              d.state === 'future' ? (
                <span key={d.day} />
              ) : (
                <span
                  key={d.day}
                  data-tip={describeSync(d)}
                  className={`a-pop aspect-square max-h-[16px] rounded-[3px] transition-transform hover:scale-125 ${d.day === todayKey ? 'ring-2 ring-ink ring-offset-1 ring-offset-surface' : ''}`}
                  style={{ background: SYNC_STYLE[d.state].fill, animationDelay: `${Math.floor(i / 7) * 12}ms` }}
                />
              )
            )}
          </div>
        </div>
        {layer}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[13px] text-ink-2">
        {Object.values(SYNC_STYLE).map(s => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px]" style={{ background: s.fill }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Insights({ data, visits }: { data: Data; visits: Visits | null }) {
  const { daily, syncWeeks, syncTotals, todayKey } = data;
  const last7 = daily.slice(-7);
  const today = daily[daily.length - 1];
  const avg = Math.round(last7.reduce((n, d) => n + d.read, 0) / 7);
  const listens = last7.reduce((n, d) => n + d.listen, 0);
  const counted = daily.some(d => d.read > 0 || d.listen > 0);
  const recentFails = useMemo(() => syncWeeks.flat().filter(d => d.state === 'failed').slice(-5).reverse(), [syncWeeks]);
  const reliability = syncTotals.daysRan > 0 ? Math.round(((syncTotals.daysRan - syncTotals.daysFailed) / syncTotals.daysRan) * 100) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-1">
          <h3 className="text-[15px] font-semibold text-ink">Readers</h3>
          <p className="text-[13px] text-ink-2">People who opened a devotional, counted once per phone or computer each day.</p>
        </div>
        <dl className="m-0 grid grid-cols-3 gap-4">
          <Stat label="Today" value={today.read.toLocaleString()} />
          <Stat label="Daily average" value={avg.toLocaleString()} note="last 7 days" />
          <Stat label="Listened" value={listens.toLocaleString()} note="last 7 days" />
        </dl>
        <DayBars
          label="Readers each day"
          bars={daily.map(d => ({ day: d.day, value: d.read, tip: `${fullDay(d.day)}: ${plural(d.read, 'reader')}, ${plural(d.listen, 'listener')}` }))}
        />
        {!counted && <p className="text-[13px] text-ink-2">Counting started with this update, so the chart fills in as people read.</p>}
      </Panel>

      <VisitorsPanel visits={visits} />

      <Panel className="flex flex-col gap-5 p-5 lg:col-span-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-[15px] font-semibold text-ink">Nightly sync</h3>
          <p className="text-[13px] text-ink-2">
            {reliability === null
              ? 'No runs in the last six months.'
              : `Worked on ${reliability}% of the days it ran in the last six months and brought in ${plural(syncTotals.posts, 'devotional')}.`}
          </p>
        </div>
        <SyncHeatmap weeks={syncWeeks} todayKey={todayKey} />
        <details className="text-[13px] text-ink-2">
          <summary className="cursor-pointer select-none">
            {recentFails.length > 0 ? `Recent failures (${recentFails.length})` : 'Show as a list'}
          </summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
            {(recentFails.length > 0 ? recentFails : syncWeeks.flat().filter(d => d.state !== 'future').slice(-7).reverse()).map(d => (
              <li key={d.day}>{describeSync(d)}</li>
            ))}
          </ul>
        </details>
      </Panel>
    </div>
  );
}
