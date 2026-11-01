import React from 'react';
import { Meter, Panel, Tag } from '../ui';
import { shortDate } from '@/lib/admin/format';
import type { NeonUsage, UsageLevel } from '@/lib/admin/neonUsage';

const tone: Record<UsageLevel, { tag: 'ok' | 'attn' | 'bad'; meter: 'ink' | 'attn' | 'bad'; label: string }> = {
  ok: { tag: 'ok', meter: 'ink', label: 'On track' },
  watch: { tag: 'attn', meter: 'attn', label: 'Watch' },
  warn: { tag: 'attn', meter: 'attn', label: 'Running high' },
  critical: { tag: 'bad', meter: 'bad', label: 'Almost out' },
};

/** Neon compute hours for the month: the allowance that took the site down once. */
export default function DatabaseUsage({ usage, configured, error }: { usage: NeonUsage | null; configured: boolean; error?: string | null }) {
  if (!configured) {
    return (
      <Panel className="p-5">
        <p className="text-[14px] text-ink-2">
          Not connected. Add <code>NEON_API_KEY</code> and <code>NEON_PROJECT_ID</code> in Vercel to see how many of Neon’s monthly compute hours are used, and to get a Discord alert before they run out.
        </p>
      </Panel>
    );
  }
  if (!usage) {
    return (
      <Panel className="p-5">
        <p className="text-[14px] text-ink-2">
          Couldn’t read the usage from Neon just now{error ? <>: <code>{error}</code></> : ''}. Check the <code>NEON_API_KEY</code> and <code>NEON_PROJECT_ID</code> in Vercel.
        </p>
      </Panel>
    );
  }

  const t = tone[usage.level];
  return (
    <Panel className="flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tnum text-[15px] text-ink">
          <strong className="font-semibold">{usage.usedHours}</strong> of {usage.limitHours} compute hours used ({usage.percent}%)
        </p>
        <Tag tone={t.tag}>{t.label}</Tag>
      </div>
      <Meter value={usage.percent} tone={t.meter} label={`${usage.percent}% of Neon's monthly compute hours used`} />
      <p className="text-[13px] text-ink-2">
        {usage.projectedPercent !== null && <>At this pace the month ends at about {usage.projectedPercent}%. </>}
        Resets {shortDate(usage.periodEnd)}, in {usage.daysLeft} day{usage.daysLeft === 1 ? '' : 's'}. At 100% Neon blocks the database and the site goes down.
      </p>
    </Panel>
  );
}
