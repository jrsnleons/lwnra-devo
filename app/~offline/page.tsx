'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import Reader from '@/components/reader/Reader';
import ReaderShell from '@/components/reader/ReaderShell';
import { formatLongDate } from '@/lib/format/date';
import { KEYS, readJSON, type SavedDevotional } from '@/components/reader/storage';

// Shown by the service worker when a page can't load. Saved devotionals are
// kept whole in this browser, so they can still be read here.
export default function OfflinePage() {
  const [saved, setSaved] = useState<SavedDevotional[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const list = readJSON<SavedDevotional[]>(KEYS.favorites, []);
    setSaved(Array.isArray(list) ? [...list].sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime))) : []);
  }, []);

  const open = saved?.find(s => s.id === openId);
  if (open) {
    return (
      <Reader
        devotional={{ ...open, createdTime: String(open.createdTime), reflectionQuestions: open.reflectionQuestions ?? [] }}
        translations={[]}
        older={null}
        newer={null}
        hrefFor={() => '/~offline'}
      />
    );
  }

  return (
    <ReaderShell>
      <div className="mx-auto flex max-w-[640px] flex-col gap-8 px-6 pb-20 pt-12">
        <div className="flex flex-col gap-3">
          <p className="inline-flex items-center gap-2 text-[14px] font-medium text-r-ink-2">
            <WifiOff size={16} aria-hidden="true" /> You’re offline
          </p>
          <h1 className="font-r-serif text-[30px] font-medium leading-tight">
            {saved && saved.length > 0 ? 'Your saved devotionals are still here' : 'This page needs a connection'}
          </h1>
          <p className="text-r-ink-2">
            {saved && saved.length > 0
              ? 'Today’s devotional will load once you’re back online. Until then, open one you saved.'
              : 'Today’s devotional will load once you’re back online. Devotionals you save are kept on this device for times like this.'}
          </p>
        </div>

        {saved && saved.length > 0 && (
          <ul className="divide-y divide-r-line border-y border-r-line">
            {saved.map(s => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpenId(s.id)} className="flex w-full flex-col gap-0.5 py-3 text-left">
                  <span className="font-r-serif text-[18px]">{s.title}</span>
                  <span className="text-[14px] text-r-ink-2">{formatLongDate(s.createdTime)}{s.scripture ? ` · ${s.scripture}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div>
          <button type="button" onClick={() => window.location.reload()} className="h-11 rounded-lg border border-r-line-2 px-4 text-[15px] font-medium hover:bg-r-wash">
            Try again
          </button>
        </div>
      </div>
    </ReaderShell>
  );
}
