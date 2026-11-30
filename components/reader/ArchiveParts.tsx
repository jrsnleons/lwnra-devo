"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, Trash2 } from 'lucide-react';
import { formatLongDate } from '@/lib/format/date';
import { streakIsAlive } from '@/lib/format/streak';
import ReaderShell from './ReaderShell';
import { KEYS, readJSON, readString, useFavorites, useSavedVerses } from './storage';
import { useVerseLookup } from './VerseDialog';
import { devotionalPath } from '@/lib/links';

const HistoryContext = createContext<Set<string>>(new Set());

/** Loads the reader's history once so every calendar day can show a read mark. */
export function ReadHistory({ children }: { children: React.ReactNode }) {
  const [read, setRead] = useState<Set<string>>(new Set());
  useEffect(() => {
    setRead(new Set(readJSON<string[]>(KEYS.history, [])));
  }, []);
  return <HistoryContext.Provider value={read}>{children}</HistoryContext.Provider>;
}

export function ReadMark({ id }: { id: string }) {
  const read = useContext(HistoryContext);
  if (!read.has(id)) return null;
  return (
    <span className="inline-flex text-r-gold-ink" title="You read this">
      <Check size={12} strokeWidth={2.6} aria-hidden="true" />
      <span className="sr-only">, read</span>
    </span>
  );
}

export function StreakNote({ count }: { count: number }) {
  const [streak, setStreak] = useState(0);
  useEffect(() => {
    const last = readString(KEYS.lastRead);
    const today = new Date().toLocaleDateString('sv');
    // A streak only counts if it is still running (days the site was down don't break it).
    setStreak(streakIsAlive(last, today) ? Number(readString(KEYS.streak)) || 0 : 0);
  }, []);
  return (
    <p className="text-r-ink-2">
      {count.toLocaleString('en-PH')} devotional{count === 1 ? '' : 's'}.
      {streak >= 2 && ` You’ve read ${streak} days in a row.`}
    </p>
  );
}

/** The reader's saved devotionals and verses, kept in this browser. */
export function SavedList() {
  const [favorites, setFavorites, favLoaded] = useFavorites();
  const [verses, setVerses, versesLoaded] = useSavedVerses();
  const lookup = useVerseLookup();

  if (!favLoaded || !versesLoaded) return <p className="text-r-ink-2">Loading…</p>;

  if (favorites.length === 0 && verses.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-r-line-2 px-6 py-14 text-center">
        <Bookmark size={22} aria-hidden="true" className="text-r-gold-ink" />
        <p className="font-r-serif text-[18px]">Nothing saved yet</p>
        <p className="max-w-[44ch] text-r-ink-2">Press Save on a devotional to keep it here. Saved devotionals open even without a connection.</p>
      </div>
    );
  }

  const sorted = [...favorites].sort((a, b) => b.createdTime.localeCompare(a.createdTime));

  return (
    <div className="flex flex-col gap-10">
      {sorted.length > 0 && (
        <section aria-labelledby="saved-dev-h" className="flex flex-col gap-3">
          <h2 id="saved-dev-h" className="text-[15px] font-semibold">Devotionals</h2>
          <ul className="divide-y divide-r-line border-y border-r-line">
            {sorted.map(f => (
              <li key={f.id} className="flex items-center gap-3 py-3">
                <Link href={devotionalPath(f.id)} className="flex min-w-0 flex-1 flex-col gap-0.5 text-r-ink no-underline hover:underline hover:underline-offset-4">
                  <span className="font-r-serif text-[18px]">{f.title}</span>
                  <span className="text-[14px] text-r-ink-2">{formatLongDate(f.createdTime)}{f.scripture ? ` · ${f.scripture}` : ''}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setFavorites(prev => prev.filter(x => x.id !== f.id))}
                  aria-label={`Remove ${f.title} from saved`}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {verses.length > 0 && (
        <section aria-labelledby="saved-verse-h" className="flex flex-col gap-3">
          <h2 id="saved-verse-h" className="text-[15px] font-semibold">Verses</h2>
          <ul className="divide-y divide-r-line border-y border-r-line">
            {verses.map(v => (
              <li key={v.reference} className="flex items-start gap-3 py-3">
                <button type="button" onClick={() => lookup(v.reference, v.devotionalTitle)} className="flex min-w-0 flex-1 flex-col gap-1 text-left">
                  <span className="font-medium text-r-gold-ink">{v.reference}</span>
                  <span className="line-clamp-2 font-r-serif text-[16px] text-r-ink">{v.text}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVerses(prev => prev.filter(x => x.reference !== v.reference))}
                  aria-label={`Remove ${v.reference} from saved`}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The archive's frame: the shared shell with a way back to today. */
export function ArchiveShell({ children }: { children: React.ReactNode }) {
  return (
    <ReaderShell
      center={<Link href="/" className="inline-flex h-11 items-center rounded-lg px-3 text-[14px] font-medium text-r-ink hover:bg-r-wash">Back to today’s devotional</Link>}
      phoneCenter={<span className="text-[15px] font-medium">All devotionals</span>}
    >
      <ReadHistory>{children}</ReadHistory>
    </ReaderShell>
  );
}
