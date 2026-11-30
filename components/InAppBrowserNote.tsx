"use client";

import React, { useEffect, useState } from 'react';
import { Compass, X } from 'lucide-react';
import { chromeIntentUrl, detectInAppBrowser, type InAppBrowser } from '@/lib/inAppBrowser';
import { KEYS, readString } from './reader/storage';

const DISMISSED_UNTIL = 'lwnra_inapp_note_until';
const SNOOZE_DAYS = 14;

const snoozed = () => {
  try {
    return Number(localStorage.getItem(DISMISSED_UNTIL) || 0) > Date.now();
  } catch {
    return false;
  }
};
const snooze = () => {
  try {
    localStorage.setItem(DISMISSED_UNTIL, String(Date.now() + SNOOZE_DAYS * 86_400_000));
  } catch {}
};

/**
 * Inside Facebook, Instagram or Messenger's built-in browser the site can't be
 * installed and reminders don't work. Suggest opening it in Safari or Chrome:
 * on Android one tap does it; on iPhone the app's own menu does, so say where.
 */
export default function InAppBrowserNote() {
  const [app, setApp] = useState<InAppBrowser | null>(null);
  const [android, setAndroid] = useState(false);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const found = detectInAppBrowser(ua);
    if (!found || snoozed()) return;
    setApp(found);
    setAndroid(/Android/i.test(ua));
    // Let the welcome screen go first on a first visit; otherwise after a moment.
    const firstVisit = readString(KEYS.welcome) === null;
    const t = setTimeout(() => setShow(true), firstVisit ? 15_000 : 4_000);
    return () => clearTimeout(t);
  }, []);

  if (!app || !show) return null;

  const close = () => {
    setShow(false);
    snooze();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      // Clipboard blocked: the steps still work.
    }
  };

  return (
    <div
      role="region"
      aria-label="Open in your browser"
      className="fixed inset-x-4 bottom-[calc(80px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-start gap-3 rounded-xl border border-r-line bg-r-raised py-3 pl-4 pr-2 text-r-ink shadow-[0_10px_40px_rgba(0,0,0,0.12)]"
    >
      <Compass size={20} aria-hidden="true" className="mt-0.5 flex-none text-r-gold-ink" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-[14px] leading-snug">
          <span className="font-medium">You’re reading inside {app}.</span>{' '}
          <span className="text-r-ink-2">
            {android
              ? 'Open it in Chrome to add it to your home screen and get the morning reminder.'
              : <>To add it to your home screen and get the morning reminder, tap <strong className="font-medium">•••</strong> and choose <strong className="font-medium">Open in external browser</strong>.</>}
          </span>
        </p>
        <div className="flex gap-2">
          {android ? (
            <a href={chromeIntentUrl(location.href)} className="flex h-10 items-center rounded-lg bg-r-ink px-3.5 text-[14px] font-medium text-r-bg no-underline">
              Open in Chrome
            </a>
          ) : (
            <button type="button" onClick={copy} className="h-10 rounded-lg bg-r-ink px-3.5 text-[14px] font-medium text-r-bg">
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Not now"
        className="flex h-11 w-9 flex-none items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
