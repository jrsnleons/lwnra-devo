"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, OctagonPause, Play } from 'lucide-react';
import { useToast } from '../Toast';
import { btn, field, hint } from '../ui';
import { stamp } from '@/lib/admin/format';

const DEFAULT_MESSAGE = 'We’re making a few improvements to the devotionals. Please check back again soon.';

/** The emergency switch: hide the devotionals and show readers a "back soon" page. */
export default function PauseSite({ on, message, since }: { on: boolean; message: string; since: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState(message);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (next: boolean, done: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/site-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: next, message: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      toast(done, 'success');
      setConfirming(false);
      router.refresh();
    } catch (err) {
      toast(err instanceof Error && err.message ? err.message : 'Could not save. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const messageField = (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="pause-message" className="text-[14px] font-semibold text-ink">Message for readers</label>
      <textarea
        id="pause-message"
        rows={2}
        maxLength={280}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={DEFAULT_MESSAGE}
        className={`${field} resize-y font-reading text-[15px]`}
      />
      <p className={hint}>Shown under “We’ll be right back”. Leave it empty for the wording above.</p>
    </div>
  );

  if (on) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border border-[#e6b9a3] bg-attn-wash p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
            <p className="flex items-center gap-2 text-[16px] font-semibold text-attn">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-attn-mark opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-attn-mark" />
              </span>
              The site is paused
            </p>
            <p className="text-[14px] text-ink-2">
              Readers see the “We’ll be right back” page{since ? ` since ${stamp(since)}` : ''}. You can still open the site and do everything here.
            </p>
          </div>
          <button type="button" onClick={() => save(false, 'The site is back on for everyone.')} disabled={busy} className={btn('primary')}>
            {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
            Turn the site back on
          </button>
        </div>
        {messageField}
        <div>
          <button type="button" onClick={() => save(true, 'Message updated.')} disabled={busy || text === message} className={btn('default', 'sm')}>
            Update message
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-rule bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="min-w-0 flex-[1_1_320px] text-[14px] text-ink-2">
          If something goes wrong, pause the site. Readers see a calm “We’ll be right back” page instead of the devotionals until you turn it back on. Nothing is deleted, and the admin keeps working.
        </p>
        {!confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={btn('default')}>
            <OctagonPause size={15} aria-hidden="true" className="text-bad" /> Pause the site
          </button>
        )}
      </div>
      {confirming && (
        <div className="flex flex-col gap-4 border-t border-rule pt-4">
          {messageField}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => save(true, 'The site is paused. Readers now see the back-soon page.')} disabled={busy} className={btn('danger')}>
              {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Pause now
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={btn('ghost')}>Cancel</button>
            <span className={hint}>Readers see it within a few seconds.</span>
          </div>
        </div>
      )}
    </div>
  );
}
