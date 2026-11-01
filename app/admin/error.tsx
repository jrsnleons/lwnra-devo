"use client";

import Link from 'next/link';
import { btn, EmptyState, SectionTitle } from '@/components/admin/ui';
import EmergencyPause from '@/components/admin/system/EmergencyPause';

/** A page that can't load (usually the database) no longer takes the admin down with it. */
export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col gap-8">
      <EmptyState title="This page couldn’t load">
        The database may be down or slow. Nothing was lost. You can try again, and the emergency pause below works either way.
      </EmptyState>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={reset} className={btn('primary')}>Try again</button>
        <Link href="/admin/system" className={btn('default')}>Open System</Link>
      </div>
      <section aria-labelledby="pause-h" className="flex flex-col gap-3.5">
        <SectionTitle id="pause-h">Emergency pause</SectionTitle>
        <EmergencyPause />
      </section>
    </div>
  );
}
