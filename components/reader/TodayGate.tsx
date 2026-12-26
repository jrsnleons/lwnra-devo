"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { awaitingToday, manilaDayStart, manilaToday } from '@/lib/format/manila';
import { formatLongDate } from '@/lib/format/date';
import { devotionalPath } from '@/lib/links';
import ReaderShell from './ReaderShell';
import { DayNav, type Neighbor } from './Reader';

/**
 * The home page's "is there a devotional for today?" check. The page is
 * pre-built and cached, so the answer comes from the reader's clock (in Manila
 * time), not from when the page was built. `children` is today's devotional.
 */
export default function TodayGate({
  latest,
  serverToday,
  announcement,
  children,
}: {
  /** The newest live devotional. */
  latest: Neighbor;
  /** Manila day when the page was built, so the first render matches the server. */
  serverToday: string;
  announcement?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [today, setToday] = useState(serverToday);
  const waiting = awaitingToday(latest.createdTime, today);

  // A page built on an earlier day: judge by the real date and fetch a fresh one.
  useEffect(() => {
    const now = manilaToday();
    setToday(now);
    if (now !== serverToday) router.refresh();
  }, [serverToday, router]);

  // Coming back to an open app: pick up a new day, or a devotional posted since.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const now = manilaToday();
      if (waiting || now !== today) router.refresh();
      setToday(now);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [waiting, today, router]);

  if (!waiting) return <>{children}</>;
  return <NotYet latest={latest} today={today} announcement={announcement} />;
}

/** Shown in place of the devotional until today's is posted. The rest of the app works as usual. */
function NotYet({ latest, today, announcement }: { latest: Neighbor; today: string; announcement?: string }) {
  const date = manilaDayStart(today).toISOString();
  const router = useRouter();

  // The left arrow key goes to the last devotional, as it does on reading pages.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
      if (e.key === 'ArrowLeft') router.push(devotionalPath(latest.id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [latest.id, router]);

  return (
    <ReaderShell
      announcement={announcement}
      center={<DayNav date={date} older={latest} newer={null} />}
      phoneCenter={<DayNav date={date} older={latest} newer={null} compact />}
    >
      <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 px-6 py-20 text-center md:py-28">
        <p className="r-rubric">{formatLongDate(date)}</p>
        <h1 className="font-r-serif text-[28px] font-medium leading-tight">No devotional available yet</h1>
        <p className="max-w-[40ch] text-r-ink-2">
          Today’s devotional hasn’t been posted yet. Please check back a little later.
        </p>
        <Link
          href={devotionalPath(latest.id)}
          className="mt-4 flex w-full max-w-[360px] flex-col gap-1 rounded-xl border border-r-line-2 bg-r-raised px-5 py-4 text-r-ink no-underline hover:bg-r-wash"
        >
          <span className="text-[14px] text-r-ink-2">Read the last one, {formatLongDate(latest.createdTime)}</span>
          <span className="font-r-serif text-[19px]">{latest.title}</span>
        </Link>
        <Link href="/archive" className="inline-flex h-11 items-center text-[15px] text-r-gold-ink underline underline-offset-4">
          See all devotionals
        </Link>
      </div>
    </ReaderShell>
  );
}
