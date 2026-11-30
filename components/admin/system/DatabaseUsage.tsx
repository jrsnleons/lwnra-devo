import React from 'react';
import { Panel } from '../ui';
import { shortDate } from '@/lib/admin/format';
import type { DatabaseInfo } from '@/lib/services/databaseInfo';

function megabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb < 10 ? mb.toFixed(1) : String(Math.round(mb));
}

/** The MySQL database on Hostinger: its size and how far back the archive goes. */
export default function DatabaseUsage({ info, error }: { info: DatabaseInfo | null; error?: string | null }) {
  if (!info) {
    return (
      <Panel className="p-5">
        <p className="text-[14px] text-ink-2">
          Couldn’t read the database just now{error ? <>: <code>{error}</code></> : ''}.
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="flex flex-col gap-2 p-5">
      <p className="tnum text-[15px] text-ink">
        <strong className="font-semibold">{megabytes(info.bytes)} MB</strong> on the server, {info.devotionals} devotional
        {info.devotionals === 1 ? '' : 's'}
        {info.oldest ? <> going back to {shortDate(info.oldest)}</> : null}.
      </p>
      <p className="text-[13px] text-ink-2">
        Hostinger’s MySQL on the same server as the site, with no usage limit. Devotionals and their audio are kept
        for a year; {info.events.toLocaleString('en-US')} analytics events stored (kept 400 days).
      </p>
    </Panel>
  );
}
