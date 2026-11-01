"use client";

import { useCallback, useEffect, useState } from 'react';
import { nextStreak } from '@/lib/format/streak';

// Everything a reader keeps lives in their own browser. The keys are the ones
// the previous reader used, so saved devotionals, highlights and history carry
// over unchanged.
export const KEYS = {
  favorites: 'lwnra_favorites',
  history: 'lwnra_reading_history',
  verses: 'lwnra_verse_bookmarks',
  translation: 'lwnra_preferred_translation',
  face: 'lwnra_font_theme',
  size: 'lwnra_text_size',
  lastRead: 'lwnra_last_read_date',
  streak: 'lwnra_streak_count',
  announcement: 'announcementDismissed',
  /** Set once the one-time "what’s new" for the redesign has been closed. */
  welcome: 'lwnra_welcome_v1',
  highlights: (id: string) => `lwnra_highlights_${id}`,
} as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch {
    // Private mode or full storage: the setting just won't persist.
  }
}

export function readString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** A value persisted under `key`, loaded after mount so server and client render the same first frame. */
export function useStored<T>(key: string, fallback: T, parse: (raw: unknown) => T | undefined = v => v as T) {
  const [value, setValue] = useState<T>(fallback);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const raw = readJSON<unknown>(key, undefined);
    const parsed = raw === undefined ? undefined : parse(raw);
    setValue(parsed === undefined ? fallback : parsed);
    setLoaded(true);
    // fallback and parse are treated as constants for a given key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue(prev => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        write(key, resolved);
        return resolved;
      });
    },
    [key]
  );

  return [value, update, loaded] as const;
}

// ─── Text settings ──────────────────────────────────────────────────────────

// The top steps are for readers who need large print; 19px is the default.
export const TEXT_SIZES = [16, 17, 19, 21, 24, 27, 30, 34, 38] as const;
export const DEFAULT_SIZE_INDEX = 2;
export type Face = 'serif' | 'sans';

export function useTextSettings() {
  const [sizeIndex, setSizeIndex] = useStored<number>(KEYS.size, DEFAULT_SIZE_INDEX, v =>
    typeof v === 'number' && v >= 0 && v < TEXT_SIZES.length ? v : undefined
  );
  const [face, setFaceState] = useState<Face>('serif');

  useEffect(() => {
    const saved = readString(KEYS.face);
    if (saved === 'serif' || saved === 'sans') setFaceState(saved);
  }, []);

  const setFace = (f: Face) => {
    setFaceState(f);
    write(KEYS.face, f);
  };

  return { sizeIndex, setSizeIndex, size: TEXT_SIZES[sizeIndex], face, setFace };
}

// ─── Saved devotionals, verses, history ─────────────────────────────────────

export interface SavedDevotional {
  id: string;
  title: string;
  scripture: string;
  createdTime: string;
  content: string;
  prayer: string;
  reflectionQuestions: string[];
  verses?: string[];
  permalinkUrl?: string;
}

export interface SavedVerse {
  reference: string;
  text: string;
  devotionalTitle: string;
  savedAt: string;
}

const asArray = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : undefined);

export function useFavorites() {
  return useStored<SavedDevotional[]>(KEYS.favorites, [], asArray<SavedDevotional>);
}

export function useSavedVerses() {
  return useStored<SavedVerse[]>(KEYS.verses, [], asArray<SavedVerse>);
}

export function useReadHistory() {
  return useStored<string[]>(KEYS.history, [], asArray<string>);
}

/**
 * Tells the dashboard someone read or listened today. At most once per kind per
 * device per Manila day, so the counts mean people rather than page loads.
 */
export function reportVisit(kind: 'read' | 'listen') {
  try {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    const k = `lwnra_counted_${kind}`;
    if (readString(k) === today) return;
    write(k, today);
    const body = JSON.stringify({ kind });
    if (!navigator.sendBeacon?.('/api/stats', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/stats', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    }
  } catch {
    // Counting is best effort and must never get in the way of reading.
  }
}

/** Marks a devotional as read (keeps the last 400) and returns the reading streak. */
export function useMarkRead(id: string | null) {
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    if (!id) return;
    const history = readJSON<string[]>(KEYS.history, []);
    if (!history.includes(id)) write(KEYS.history, [...history, id].slice(-400));
    reportVisit('read');

    // Consecutive days on which the reader opened a devotional, in their own time zone.
    const dayKey = (d: Date) => d.toLocaleDateString('sv');
    const today = dayKey(new Date());
    const last = readString(KEYS.lastRead);
    const prev = { last, count: Number(readString(KEYS.streak)) || 0 };
    const next = nextStreak(prev, today);
    if (last !== today) {
      write(KEYS.lastRead, next.last);
      write(KEYS.streak, String(next.count));
    }
    const count = next.count;
    setStreak(Math.max(count, 1));
  }, [id]);

  return streak;
}
