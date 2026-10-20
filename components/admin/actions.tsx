"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, RefreshCw } from 'lucide-react';
import { useToast } from './Toast';
import { btn } from './ui';

/** Runs the Facebook sync now (the same job as the 4:15 AM cron). */
export function FetchFromFacebookButton({ label = 'Fetch from Facebook', size = 'md' as 'md' | 'sm' }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/scrape', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast(data.message || 'Sync finished.', 'success');
        router.refresh();
      } else {
        toast(data.error || 'The sync failed. The System page has the details.', 'error');
        router.refresh();
      }
    } catch {
      toast('Could not reach the server. Check your connection and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={run} disabled={busy} className={btn('default', size)}>
      {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
      {busy ? 'Fetching…' : label}
    </button>
  );
}

/**
 * Starts narration for a devotional. With `sections`, only those are
 * regenerated (used for "Try again" on a partial failure).
 */
export function GenerateAudioButton({
  devotionalId,
  sections,
  label = 'Generate audio',
}: {
  devotionalId: string;
  sections?: string[];
  label?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/audio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devotionalId, sections: sections && sections.length > 0 ? sections : undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast('Narration started. It takes a minute or two; this page will show it when it is ready.', 'success');
        setTimeout(() => router.refresh(), 4000);
      } else {
        toast(data.error || 'Narration could not start.', 'error');
      }
    } catch {
      toast('Could not reach the server. Check your connection and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={run} disabled={busy} className={btn('default', 'sm')}>
      {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {busy ? 'Starting…' : label}
    </button>
  );
}
