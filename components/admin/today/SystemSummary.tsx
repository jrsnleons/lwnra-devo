"use client";

import Link from 'next/link';
import { stamp } from '@/lib/admin/format';
import { formatBytes, useServiceStatus } from '../useServiceStatus';

type Tone = 'ok' | 'attn' | 'bad' | 'wait';
const dotTone: Record<Tone, string> = { ok: 'bg-ok', attn: 'bg-attn-mark', bad: 'bg-bad', wait: 'bg-rule-2' };

function Row({ tone, label, value, valueTone }: { tone: Tone; label: string; value: string; valueTone?: 'attn' | 'bad' }) {
  return (
    <li className="flex items-center gap-2.5 border-b border-rule py-2.5 last:border-b-0">
      <span className={`h-2 w-2 flex-none rounded-full ${dotTone[tone]}`} aria-hidden="true" />
      <span className="flex-1">{label}</span>
      <span className={`tnum text-right ${valueTone === 'attn' ? 'font-medium text-attn' : valueTone === 'bad' ? 'font-medium text-bad' : 'text-ink-2'}`}>{value}</span>
    </li>
  );
}

export default function SystemSummary({
  lastSync,
  tokenDays,
  tokenNeverExpires = false,
}: {
  lastSync: { status: string; triggeredAt: string; postsSynced: number } | null;
  tokenDays: number | null;
  tokenNeverExpires?: boolean;
}) {
  const { status, loading } = useServiceStatus();

  const syncOk = lastSync?.status === 'SUCCESS';
  const tokenTone: Tone = tokenDays === null ? 'ok' : tokenDays <= 0 ? 'bad' : tokenDays <= 14 ? 'attn' : 'ok';

  return (
    <section aria-labelledby="sys-h" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="sys-h" className="text-[16px] font-semibold">System</h2>
        <Link href="/admin/system" className="text-[14px] text-gold-ink">Details</Link>
      </div>
      <ul className="rounded-lg border border-rule bg-surface px-4">
        <Row
          tone={!lastSync ? 'wait' : syncOk ? 'ok' : 'bad'}
          label="Nightly sync"
          value={!lastSync ? 'No runs yet' : syncOk ? `${stamp(lastSync.triggeredAt).replace(/^\w+, /, '')} · ${lastSync.postsSynced} new` : 'Failed'}
          valueTone={lastSync && !syncOk ? 'bad' : undefined}
        />
        <Row
          tone={tokenTone}
          label="Facebook access"
          value={tokenNeverExpires ? 'Never expires' : tokenDays === null ? 'Set in environment' : tokenDays <= 0 ? 'Expired' : `${tokenDays} days left`}
          valueTone={tokenTone === 'attn' ? 'attn' : tokenTone === 'bad' ? 'bad' : undefined}
        />
        <Row
          tone={loading ? 'wait' : status?.elevenlabs.connected ? (status.elevenlabs.usagePct >= 90 ? 'attn' : 'ok') : 'bad'}
          label="Narration"
          value={loading ? 'Checking…' : status?.elevenlabs.connected ? `${Math.round(status.elevenlabs.usagePct)}% of monthly characters` : 'Not reachable'}
          valueTone={!loading && !status?.elevenlabs.connected ? 'bad' : undefined}
        />
        <Row
          tone={loading ? 'wait' : status?.r2.connected ? 'ok' : 'bad'}
          label="Audio storage"
          value={loading ? 'Checking…' : status?.r2.connected ? `${formatBytes(status.r2.totalSizeBytes)} of 10 GB` : 'Not reachable'}
          valueTone={!loading && !status?.r2.connected ? 'bad' : undefined}
        />
      </ul>
    </section>
  );
}
