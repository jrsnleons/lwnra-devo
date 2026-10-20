"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useToast } from '../Toast';
import { btn, field, hint, label } from '../ui';

export default function AnnouncementForm({ active, text }: { active: boolean; text: string }) {
  const router = useRouter();
  const toast = useToast();
  const [isActive, setIsActive] = useState(active);
  const [message, setMessage] = useState(text);
  const [saving, setSaving] = useState(false);
  const dirty = isActive !== active || message !== text;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActive && !message.trim()) {
      toast('Write the message before showing the announcement.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/update-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ announcementText: message, announcementActive: isActive }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast(isActive ? 'Announcement is showing on the site.' : 'Announcement is hidden.', 'success');
      router.refresh();
    } catch (err) {
      toast(err instanceof Error && err.message ? err.message : 'Could not save the announcement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="ann" className={label}>Message</label>
        <textarea
          id="ann"
          rows={3}
          maxLength={280}
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="e.g. Prayer & Worship Night is this Friday at 7 PM in the main hall."
          aria-describedby="ann-hint"
          className={field}
        />
        <p id="ann-hint" className={hint}>One quiet line under the top bar of the reading site. {message.length}/280</p>
      </div>
      <label className="flex items-center gap-2.5 text-[14px]">
        <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#2b2620]" />
        Show it on the site
      </label>
      <div>
        <button type="submit" disabled={saving || !dirty} className={btn('primary')}>
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Save announcement
        </button>
      </div>
    </form>
  );
}
