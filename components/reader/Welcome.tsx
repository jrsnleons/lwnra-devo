"use client";

import SheetHandle from './SheetHandle';
import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ALargeSmall, Bell, Bookmark, CalendarDays, Check, Headphones, Sparkles } from 'lucide-react';
import { KEYS, readString, write } from './storage';
import { useReminder } from './useReminder';
import { CrossMark } from './ReaderShell';

// What changed in the redesign. Everyone sees it once on this device; bump the
// storage key (lwnra_welcome_v1) to announce a later update the same way.
const WHATS_NEW = [
  { icon: Sparkles, title: 'A cleaner page', body: 'Calmer colours, clearer type and a dark page for evening reading.' },
  { icon: Headphones, title: 'Better listening', body: 'Press Listen to hear the devotional read aloud. The words follow along as it plays.' },
  { icon: CalendarDays, title: 'Every past devotional', body: 'Find any day on the calendar, or search them all, from All devotionals.' },
  { icon: ALargeSmall, title: 'Reading your way', body: 'Change the text size and typeface with Aa.' },
  { icon: Bookmark, title: 'Saved for later', body: 'Save the ones that speak to you. They open even without a connection.' },
];

/** A one-time "what's new" for the redesign, shown on the first visit after release. */
export default function Welcome() {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const reminder = useReminder();
  const [reminderNote, setReminderNote] = useState('');

  useEffect(() => {
    if (pathname?.startsWith('/~offline') || readString(KEYS.welcome) !== null) return;
    const t = setTimeout(() => {
      dialog.current?.showModal();
      // Focus the sheet itself so no button starts out highlighted.
      panel.current?.focus();
    }, 500);
    return () => clearTimeout(t);
  }, [pathname]);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby="welcome-title"
      // Closing any way (button, Escape, backdrop) counts as seen.
      onClose={() => write(KEYS.welcome, new Date().toISOString())}
      onClick={e => {
        if (e.target === dialog.current) close();
      }}
      className="m-auto mb-0 w-full max-w-none rounded-t-2xl border border-r-rule bg-r-raised p-0 text-r-ink backdrop:bg-black/40 md:mb-auto md:max-w-[460px] md:rounded-xl"
    >
      <SheetHandle targetRef={dialog} onDismiss={close} className="absolute inset-x-0 top-0 z-10" />
      <div ref={panel} tabIndex={-1} className="flex max-h-[92dvh] flex-col gap-6 overflow-y-auto px-6 pt-7 focus:outline-none">
        <div className="flex flex-col gap-2">
          <CrossMark />
          <h2 id="welcome-title" className="font-r-serif text-[26px] font-medium leading-tight tracking-[-0.01em]">
            Living Word NRA has a new look
          </h2>
          <p className="text-[15px] text-r-ink-2">
            We’ve refreshed the site to make your daily devotional easier to read and to listen to. Everything you saved is still here.
          </p>
        </div>

        <ul aria-label="What’s new" className="m-0 flex list-none flex-col gap-3.5 p-0">
          {WHATS_NEW.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3.5">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-r-seg text-r-gold-ink">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-medium">{title}</span>
                <span className="text-[14px] leading-snug text-r-ink-2">{body}</span>
              </span>
            </li>
          ))}
        </ul>

        {/* Stays in view on short screens while the list scrolls under it. */}
        <div className="sticky bottom-0 -mx-6 -mt-3 flex flex-col gap-2.5 bg-r-raised px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 md:pb-6">
          {(reminder.state === 'off' || reminder.state === 'busy' || reminder.state === 'on') && (
            <button
              type="button"
              disabled={reminder.state !== 'off'}
              onClick={async () => setReminderNote((await reminder.toggle()) ?? '')}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-r-rule-2 text-[15px] font-medium hover:bg-r-wash disabled:hover:bg-transparent"
            >
              {reminder.state === 'on' ? <Check size={17} aria-hidden="true" className="text-r-gold-ink" /> : <Bell size={17} aria-hidden="true" />}
              {reminder.state === 'on' ? 'Morning reminder is on' : 'Remind me each morning'}
            </button>
          )}
          {reminderNote && reminder.state !== 'on' && (
            <p role="status" className="text-[13px] text-r-ink-2">{reminderNote}</p>
          )}
          <button type="button" onClick={close} className="h-11 rounded-lg bg-r-ink text-[15px] font-medium text-r-bg">
            Start reading
          </button>
        </div>
      </div>
    </dialog>
  );
}
