"use client";

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { modelName } from '@/lib/services/ttsModels';
import { formatScheduleStamp } from '@/lib/format/date';
import { SectionTitle, Panel, Tag, EmptyState, hint } from '../ui';

interface Totals {
  runs: number;
  failedRuns: number;
  characters: number;
  credits: number;
}
interface Group extends Totals {
  label: string;
  lastUsed: string;
}
interface Usage extends Totals {
  days: number;
  currentKey: string | null;
  byKey: Group[];
  byModel: Group[];
  byDay: { day: string; characters: number; credits: number }[];
}

const RANGES = [7, 30, 90];
const n = (v: number) => Math.round(v).toLocaleString();

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-surface border border-rule rounded p-5">
      <p className="text-[13px] text-ink-2 mb-2">{label}</p>
      <span className="tnum text-[22px] font-medium text-ink">{value}</span>
      {note && <p className="text-[13px] text-ink-2 mt-1">{note}</p>}
    </div>
  );
}

function GroupTable({ title, rows, labelOf, currentKey }: { title: string; rows: Group[]; labelOf: (g: Group) => string; currentKey?: string | null }) {
  const top = Math.max(1, ...rows.map(r => r.credits));
  return (
    <div className="space-y-3">
      <SectionTitle>{title}</SectionTitle>
      <div className="border border-rule rounded overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface border-b border-rule text-ink-2">
              <th className="py-3 px-4 font-semibold">{title === 'By API key' ? 'Key' : 'Model'}</th>
              <th className="py-3 px-4 font-semibold text-right">Runs</th>
              <th className="py-3 px-4 font-semibold text-right">Characters</th>
              <th className="py-3 px-4 font-semibold text-right">Credits</th>
              <th className="py-3 px-4 font-semibold">Last used</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule text-ink">
            {rows.map(g => (
              <tr key={g.label}>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <span className={title === 'By API key' ? 'font-mono' : ''}>{labelOf(g)}</span>
                    {currentKey && g.label === currentKey && <Tag tone="ok">In use</Tag>}
                  </div>
                  <div className="mt-1.5 h-1 w-full max-w-48 rounded-full bg-[#ebe4d8]" aria-hidden>
                    <div className="h-1 rounded-full bg-ink" style={{ width: `${(g.credits / top) * 100}%` }} />
                  </div>
                </td>
                <td className="py-3 px-4 text-right tnum">
                  {g.runs}
                  {g.failedRuns > 0 && <span className="text-bad"> ({g.failedRuns} failed)</span>}
                </td>
                <td className="py-3 px-4 text-right tnum">{n(g.characters)}</td>
                <td className="py-3 px-4 text-right tnum font-medium">{n(g.credits)}</td>
                <td className="py-3 px-4 text-ink-2">{formatScheduleStamp(g.lastUsed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AudioUsage() {
  const [days, setDays] = useState(30);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setUsage(null);
    setError('');
    fetch(`/api/admin/audio/usage?days=${days}`)
      .then(async r => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Could not load usage.');
        if (live) setUsage(data);
      })
      .catch(e => live && setError(e instanceof Error ? e.message : 'Could not load usage.'));
    return () => {
      live = false;
    };
  }, [days]);

  const peak = Math.max(1, ...(usage?.byDay.map(d => d.credits) ?? []));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className={`${hint} max-w-xl`}>
          ElevenLabs counts characters, not tokens. Credits are estimated at one per character, or half on Flash and
          Turbo, so check ElevenLabs for the exact bill.
        </p>
        <div role="group" aria-label="Date range" className="flex gap-1">
          {RANGES.map(r => (
            <button
              key={r}
              onClick={() => setDays(r)}
              aria-pressed={days === r}
              className={`h-8 rounded-md border px-3 text-[13px] font-medium ${
                days === r ? 'border-ink bg-ink text-white' : 'border-rule-2 bg-surface text-ink hover:bg-white'
              }`}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <EmptyState title="Could not load usage">{error}</EmptyState>
      ) : !usage ? (
        <div className="flex items-center justify-center py-12 text-ink-2">
          <Loader2 className="animate-spin text-gold-ink" size={24} />
        </div>
      ) : usage.runs === 0 ? (
        <EmptyState title="No generations in this range">Usage will show here after audio is generated.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Credits used" value={n(usage.credits)} note="estimated" />
            <Stat label="Characters sent" value={n(usage.characters)} />
            <Stat label="Generations" value={String(usage.runs)} note={usage.failedRuns ? `${usage.failedRuns} failed or partial` : 'all succeeded'} />
            <Stat label="Average per run" value={n(usage.credits / usage.runs)} note="credits" />
          </div>

          <Panel>
            <SectionTitle>Credits per day</SectionTitle>
            <div className="mt-4 flex h-32 items-end gap-px" role="img" aria-label={`Daily credits over the last ${usage.days} days, peaking at ${n(peak)}`}>
              {usage.byDay.map(d => (
                <div key={d.day} className="flex h-full flex-1 items-end" title={`${d.day}: ${n(d.credits)} credits`}>
                  <div className="w-full rounded-t-sm bg-ink" style={{ height: `${(d.credits / peak) * 100}%`, minHeight: d.credits ? 2 : 0 }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[13px] text-ink-2">
              <span>{usage.byDay[0].day}</span>
              <span>{usage.byDay[usage.byDay.length - 1].day}</span>
            </div>
          </Panel>

          <GroupTable title="By API key" rows={usage.byKey} labelOf={g => g.label} currentKey={usage.currentKey} />
          <GroupTable title="By model" rows={usage.byModel} labelOf={g => modelName(g.label)} />
        </>
      )}
    </div>
  );
}
