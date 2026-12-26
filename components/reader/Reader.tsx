"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, CalendarDays, ChevronLeft, ChevronRight, Search, Share } from 'lucide-react';
import { AudioPlayerProvider, useAudioPlayer } from '@/components/audio/AudioPlayerProvider';
import FullPlayer from '@/components/audio/FullPlayer';
import { formatLongDate, formatScheduleStamp } from '@/lib/format/date';
import ReaderShell, { ReaderProviders, iconButton } from './ReaderShell';
import Popover from './Popover';
import TextSettings from './TextSettings';
import RichText, { normalize, paragraphs } from './RichText';
import { ListenButton, NowPlaying, NowReadingTag } from './Listening';
import { useNotice } from './Notice';
import { useVerseLookup, type Translation } from './VerseDialog';
import { DEFAULT_TRANSLATIONS } from '@/lib/translations';
import SelectionMenu from './SelectionMenu';
import ShareSheet, { type ShareTarget } from './ShareSheet';
import { ActionRail, SectionRail, type RailSection } from './DesktopRails';
import { useMediaQuery } from './useMediaQuery';
import { useSentenceHighlight } from './useSentenceHighlight';
import { KEYS, readJSON, readString, useFavorites, useMarkRead, useTextSettings, write, type SavedDevotional } from './storage';
import { devotionalPath } from '@/lib/links';
import { awaitingToday, manilaToday } from '@/lib/format/manila';

export interface ReaderDevotional {
  id: string;
  title: string;
  scripture: string;
  createdTime: string;
  content: string;
  prayer: string;
  reflectionQuestions: string[];
  permalinkUrl?: string;
  verses?: string[];
}

export interface Neighbor {
  id: string;
  title: string;
  createdTime: string;
}

export interface ReaderProps {
  devotional: ReaderDevotional;
  translations: { translation: string; reference: string; verseText: string }[];
  /** The translations to offer, in order. Defaults to ESV, NIV and NLT. */
  translationOrder?: string[];
  older: Neighbor | null;
  newer: Neighbor | null;
  announcement?: string;
  /** Set when an admin is previewing a devotional that isn't live yet. */
  scheduledFor?: string;
  /** Offer the home page as the next day when today's devotional isn't posted yet. */
  linkToToday?: boolean;
  /** Where day links point. Defaults to the shareable `/d/[id]` page. */
  hrefFor?: (id: string) => string;
}

const MANILA = 'Asia/Manila';
const weekday = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { weekday: 'long', timeZone: MANILA });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: MANILA });
const defaultHref = devotionalPath;

function readingMinutes(d: ReaderDevotional) {
  const words = [d.content, d.prayer, ...d.reflectionQuestions].join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Selected text without the verse numbers that ride along when a selection spans verses. */
function cleanQuote(text: string, section?: string): string {
  const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
  return (section === 'SCRIPTURE' ? lines.map(l => l.replace(/^\d+\s*/, '')) : lines).join(' ').replace(/\s+/g, ' ');
}

/** "John 3:16-18" narrowed to the verses a selection covers, e.g. "John 3:17". */
function verseReference(reference: string, lines: string[], from?: string, to?: string): string {
  const num = (block?: string) => {
    const i = Number(block?.split(':')[1]);
    return Number.isFinite(i) ? lines[i]?.match(/^(\d+)\s/)?.[1] : undefined;
  };
  const a = num(from);
  const b = num(to) ?? a;
  const m = reference.match(/^(.*\d):\d+(?:[-–]\d+)?$/);
  if (!a || !m) return reference;
  const [lo, hi] = [Number(a), Number(b)].sort((x, y) => x - y);
  return `${m[1]}:${lo === hi ? lo : `${lo}-${hi}`}`;
}

// ─── Day navigation ─────────────────────────────────────────────────────────

export function DayNav({ date, older, newer, todayPending, hrefFor = defaultHref, compact }: { date: string; older: Neighbor | null; newer: Neighbor | null; todayPending?: boolean; hrefFor?: (id: string) => string; compact?: boolean }) {
  return (
    <nav aria-label="Choose a day" className="flex items-center gap-0.5">
      {older ? (
        <Link href={hrefFor(older.id)} className={iconButton} aria-label={`Previous day: ${older.title}`} title="Previous day (←)">
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span className={`${iconButton} text-r-line-2 hover:bg-transparent`} aria-hidden="true"><ChevronLeft size={18} /></span>
      )}
      <Link href="/archive" className={`${iconButton} tnum ${compact ? 'px-1.5 text-[15px]' : 'gap-2.5 text-[15px]'}`} aria-label={`${formatLongDate(date)}. Open the calendar of all devotionals.`}>
        {!compact && <CalendarDays size={17} aria-hidden="true" className="text-r-ink-2" />}
        {compact ? shortDay(date) : formatLongDate(date)}
      </Link>
      {newer ? (
        <Link href={hrefFor(newer.id)} className={iconButton} aria-label={`Next day: ${newer.title}`} title="Next day (→)">
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : todayPending ? (
        <Link href="/" className={iconButton} aria-label="Today: not posted yet" title="Today (not posted yet)">
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span className={`${iconButton} text-r-line-2 hover:bg-transparent`} aria-hidden="true">
          <ChevronRight size={18} />
        </span>
      )}
    </nav>
  );
}

// ─── Page body ──────────────────────────────────────────────────────────────

type Block = { section: 'SCRIPTURE' | 'REFLECTION' | 'EXPOSITION' | 'PRAYER'; index: number; norm: string };

function ReaderBody({ devotional, translations, translationOrder = DEFAULT_TRANSLATIONS, older, newer, announcement, scheduledFor, linkToToday, hrefFor = defaultHref }: ReaderProps) {
  const router = useRouter();
  const notify = useNotice();
  const lookup = useVerseLookup();
  const audio = useAudioPlayer();
  const text = useTextSettings();
  const streak = useMarkRead(devotional.id);
  const [favorites, setFavorites] = useFavorites();
  const [textOpen, setTextOpen] = useState(false);
  const [textOpenPhone, setTextOpenPhone] = useState(false);
  const [playerClosed, setPlayerClosed] = useState(false);
  // From 1024px the player docks in the right rail instead of floating.
  const wide = useMediaQuery('(min-width: 1024px)');
  const [highlights, setHighlights] = useState<string[]>([]);
  const available = translationOrder.filter(t => translations.some(x => x.translation === t && x.verseText?.trim()));
  const [translation, setTranslation] = useState<Translation>(translationOrder[0]);

  useEffect(() => {
    const saved = readString(KEYS.translation);
    if (saved && translationOrder.includes(saved)) setTranslation(saved);
  }, [translationOrder]);

  useEffect(() => {
    setHighlights(readJSON<string[]>(KEYS.highlights(devotional.id), []));
  }, [devotional.id]);

  useEffect(() => {
    if (audio.isPlaying) setPlayerClosed(false);
  }, [audio.isPlaying]);

  const chooseTranslation = (t: Translation) => {
    setTranslation(t);
    write(KEYS.translation, t);
  };

  const saveHighlights = (next: string[]) => {
    setHighlights(next);
    write(KEYS.highlights(devotional.id), next);
  };
  const addHighlight = (s: string) => {
    if (highlights.some(h => h.toLowerCase() === s.toLowerCase())) return;
    saveHighlights([...highlights, s]);
    notify('Highlighted. Tap the highlight to remove it.');
  };
  const removeHighlight = (s: string) => {
    saveHighlights(highlights.filter(h => h.toLowerCase() !== s.toLowerCase()));
    notify('Highlight removed.');
  };

  const isSaved = favorites.some(f => f.id === devotional.id);
  const toggleSaved = () => {
    if (isSaved) {
      setFavorites(prev => prev.filter(f => f.id !== devotional.id));
      notify('Removed from your saved devotionals.');
    } else {
      const entry: SavedDevotional = { ...devotional };
      setFavorites(prev => [...prev, entry]);
      notify('Saved. You can read it later, even offline.');
    }
  };

  // The newest devotional is from an earlier day: "next" leads to today's notice.
  // Decided in the browser, because these pages are cached across midnight.
  const [todayPending, setTodayPending] = useState(false);
  useEffect(() => {
    setTodayPending(!!linkToToday && !newer && awaitingToday(devotional.createdTime, manilaToday()));
  }, [linkToToday, newer, devotional.createdTime]);

  // Arrow keys move between days; edge swipes do the same on touch screens.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
      if (e.key === 'ArrowLeft' && older) router.push(hrefFor(older.id));
      if (e.key === 'ArrowRight' && newer) router.push(hrefFor(newer.id));
      else if (e.key === 'ArrowRight' && todayPending) router.push('/');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [older, newer, todayPending, router, hrefFor]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    // Only swipes that start at the screen edge, so selecting text never changes the day.
    touch.current = t.clientX <= 32 || t.clientX >= window.innerWidth - 32 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || (window.getSelection()?.toString().trim().length ?? 0) > 0) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0 && older) router.push(hrefFor(older.id));
    if (dx < 0 && newer) router.push(hrefFor(newer.id));
    else if (dx < 0 && todayPending) router.push('/');
  };

  // ── Content blocks, and which one the narration is reading ──
  const passage = translations.find(t => t.translation === translation && t.verseText?.trim()) ?? translations.find(t => t.verseText?.trim());
  const verseLines = useMemo(() => (passage?.verseText.trim().split('\n').filter(l => l.trim()) ?? []), [passage]);
  const body = useMemo(() => paragraphs(devotional.content), [devotional.content]);
  const prayer = useMemo(() => paragraphs(devotional.prayer), [devotional.prayer]);

  const blocks = useMemo<Block[]>(
    () => [
      ...verseLines.map((l, index) => ({ section: 'SCRIPTURE' as const, index, norm: normalize(l.replace(/^\d+\s+/, '')) })),
      ...devotional.reflectionQuestions.map((q, index) => ({ section: 'REFLECTION' as const, index, norm: normalize(q) })),
      ...body.map((p, index) => ({ section: 'EXPOSITION' as const, index, norm: normalize(p) })),
      ...prayer.map((p, index) => ({ section: 'PRAYER' as const, index, norm: normalize(p) })),
    ],
    [verseLines, devotional.reflectionQuestions, body, prayer]
  );

  const railSections = useMemo<RailSection[]>(
    () => [
      ...(devotional.scripture ? [{ id: 's-passage', label: 'The Passage' }] : []),
      ...(devotional.reflectionQuestions.length > 0 ? [{ id: 's-questions', label: 'Reflect & Apply' }] : []),
      ...(body.length > 0 ? [{ id: 's-word', label: 'Today’s Word' }] : []),
      ...(prayer.length > 0 ? [{ id: 's-prayer', label: 'Prayer' }] : []),
    ],
    [devotional.scripture, devotional.reflectionQuestions.length, body.length, prayer.length]
  );

  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const share = () => setShareTarget({ id: devotional.id, title: devotional.title, scripture: passage?.reference || devotional.scripture });
  const shareQuote = (text: string, from?: string, to?: string) => {
    const section = from?.split(':')[0];
    setShareTarget({
      id: devotional.id,
      title: devotional.title,
      scripture: passage?.reference || devotional.scripture,
      createdTime: devotional.createdTime,
      quote: { text: cleanQuote(text, section), section, reference: section === 'SCRIPTURE' ? verseReference(passage?.reference || devotional.scripture, verseLines, from, to) : undefined },
    });
  };

  const listening = audio.hasInteracted && !playerClosed;
  const nowSection = listening ? audio.sections[audio.currentSectionIndex]?.section : undefined;
  const sentence = listening ? audio.sections[audio.currentSectionIndex]?.sentences?.[audio.currentSentenceIndex]?.text : undefined;
  const now = useMemo(() => {
    if (!nowSection || !sentence) return null;
    const probe = normalize(sentence).slice(0, 48);
    if (probe.length < 8) return null;
    const hit = blocks.find(b => b.section === nowSection && b.norm.includes(probe));
    return hit ? `${hit.section}:${hit.index}` : null;
  }, [blocks, nowSection, sentence]);

  // Within that paragraph, mark the sentence itself where the browser can.
  useSentenceHighlight(now, sentence);

  // Bring the paragraph being read into view if it has scrolled away, unless
  // the reader turned auto-scroll off in the read-along settings.
  useEffect(() => {
    if (!now || !audio.isPlaying || !audio.settings.autoScroll || audio.isFullPlayerOpen) return;
    const el = document.querySelector<HTMLElement>(`[data-block="${now}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 200) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
  }, [now, audio.isPlaying, audio.settings.autoScroll, audio.isFullPlayerOpen]);

  const at = (section: Block['section'], index: number) => ({
    'data-block': `${section}:${index}`,
    'data-now': now === `${section}:${index}` ? 'true' : undefined,
  });

  const rich = useCallback(
    (s: string) => <RichText text={s} highlights={highlights} onReference={r => lookup(r, devotional.title)} onRemoveHighlight={removeHighlight} />,
    // removeHighlight closes over highlights, which is already a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [highlights, lookup, devotional.title]
  );

  const sectionHead = (id: string, label: string, section: string, extra?: React.ReactNode) => (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <h2 id={id} tabIndex={-1} className="r-rubric">{label}</h2>
      {nowSection === section && audio.isPlaying ? <NowReadingTag /> : extra}
    </div>
  );

  const readStyle = {
    ['--r-size' as string]: `${text.size}px`,
    ['--r-face' as string]: text.face === 'sans' ? 'var(--r-sans)' : 'var(--r-serif)',
  } as React.CSSProperties;

  const actionBtn = 'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-[13px] font-medium text-r-ink';

  return (
    <ReaderShell
      announcement={announcement}
      center={<DayNav date={devotional.createdTime} older={older} newer={newer} todayPending={todayPending} hrefFor={hrefFor} />}
      phoneCenter={<DayNav date={devotional.createdTime} older={older} newer={newer} todayPending={todayPending} hrefFor={hrefFor} compact />}
      actions={
        <>
          <ListenButton className={`${iconButton} lg:hidden`} />
          <div className="relative">
            <button type="button" className={`${iconButton} font-r-serif text-[17px]`} aria-label="Text size, typeface and page colour" aria-expanded={textOpen} onClick={() => setTextOpen(o => !o)}>
              Aa
            </button>
            <Popover open={textOpen} onClose={() => setTextOpen(false)} label="Text settings">
              <TextSettings {...text} />
            </Popover>
          </div>
          <button type="button" className={`${iconButton} lg:hidden`} aria-label="Look up a passage" onClick={() => lookup()}>
            <Search size={18} aria-hidden="true" />
          </button>
        </>
      }
      bottomBar={
        <>
          {!playerClosed && !wide && <NowPlaying onClose={() => setPlayerClosed(true)} />}
          <FullPlayer fontTheme={text.face} textSize={text.size} />
          <nav aria-label="Devotional actions" className="r-material fixed inset-x-0 bottom-0 z-30 flex border-t border-r-line px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
            {audio.hasAudio && (
              <button type="button" className={`${actionBtn} ${listening ? 'text-r-gold-ink' : ''}`} onClick={audio.isPlaying ? audio.pause : audio.play} aria-pressed={audio.isPlaying}>
                <ListenGlyph playing={audio.isPlaying} />
                {audio.isPlaying ? 'Pause' : 'Listen'}
              </button>
            )}
            <div className="relative flex flex-1">
              <button type="button" className={actionBtn} aria-expanded={textOpenPhone} onClick={() => setTextOpenPhone(o => !o)}>
                <span className="font-r-serif text-[19px] leading-[22px]" aria-hidden="true">Aa</span>
                Text
              </button>
              <Popover open={textOpenPhone} onClose={() => setTextOpenPhone(false)} label="Text settings">
                <TextSettings {...text} />
              </Popover>
            </div>
            <button type="button" className={actionBtn} onClick={toggleSaved} aria-pressed={isSaved}>
              <Bookmark key={String(isSaved)} size={22} aria-hidden="true" fill={isSaved ? 'currentColor' : 'none'} className={isSaved ? 'r-bump' : ''} />
              {isSaved ? 'Saved' : 'Save'}
            </button>
            <button type="button" className={actionBtn} onClick={share}>
              <Share size={22} aria-hidden="true" />
              Share
            </button>
          </nav>
        </>
      }
    >
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        // From 1024px the page becomes three columns: contents, text, actions.
        // The text column keeps its measure; the rails use the width around it.
        style={{ ['--r-col' as string]: `${text.size >= 24 ? 760 : 640}px` }}
        className="px-6 pb-[calc(96px+env(safe-area-inset-bottom))] pt-8 md:px-8 md:pb-16 md:pt-[72px] lg:mx-auto lg:grid lg:max-w-[1360px] lg:grid-cols-[minmax(0,1fr)_minmax(0,var(--r-col))_minmax(0,1fr)] lg:gap-x-12 lg:px-12 xl:gap-x-16"
      >
        <aside className="hidden lg:sticky lg:top-28 lg:col-start-1 lg:row-start-1 lg:mt-3 lg:flex lg:max-h-[calc(100dvh-8rem)] lg:flex-col lg:items-end lg:self-start lg:overflow-y-auto lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
          <div className="w-full max-w-[220px]">
            <SectionRail sections={railSections} />
          </div>
        </aside>
        <aside className="hidden lg:sticky lg:top-28 lg:col-start-3 lg:row-start-1 lg:mt-3 lg:block lg:max-h-[calc(100dvh-8rem)] lg:max-w-[260px] lg:self-start">
          <ActionRail
            hasAudio={audio.hasAudio}
            player={audio.hasAudio && listening ? <NowPlaying docked onClose={() => setPlayerClosed(true)} /> : null}
            isSaved={isSaved}
            onSave={toggleSaved}
            onShare={share}
            onLookup={() => lookup()}
          />
        </aside>
        <article
          // Keyed by day so the opening lines settle in again on each new devotional.
          key={devotional.id}
          className="mx-auto w-full lg:col-start-2 lg:row-start-1"
          // Large sizes get a wider column so lines don't get too short, and
          // numbers move into a gutter instead of hanging off the edge.
          style={{ ...readStyle, maxWidth: text.size >= 24 ? 760 : 640 }}
          data-large={text.size >= 24 || undefined}
          aria-labelledby="dev-title"
        >
          {scheduledFor && (
            <p className="mb-8 rounded-lg border border-r-line-2 bg-r-wash px-4 py-3 text-[14px] text-r-ink">
              Preview. This devotional goes live on {formatScheduleStamp(scheduledFor)}. Only signed-in admins can see it until then.
            </p>
          )}
          <header className="mb-10 md:mb-14">
            <h1 id="dev-title" className="r-title r-rise mb-3 font-r-serif font-medium leading-[1.15] tracking-[-0.015em] text-balance md:leading-[1.12]">
              {devotional.title}
            </h1>
            <p className="r-meta r-rise r-rise-1 tnum flex flex-wrap items-center gap-x-3.5 gap-y-1 text-r-ink-2">
              {devotional.scripture && <span>{passage?.reference || devotional.scripture}</span>}
              <span aria-hidden="true" className="text-r-line-2">·</span>
              <span>{readingMinutes(devotional)} min read</span>
            </p>
          </header>

          <div className="r-read r-rise r-rise-2" data-highlightable>
            {devotional.scripture && (
              <section aria-labelledby="s-passage">
                {sectionHead(
                  's-passage',
                  'The Passage',
                  'SCRIPTURE',
                  available.length > 1 ? (
                    <div role="group" aria-label="Translation" className="-mr-2 flex gap-0.5 font-r-sans">
                      {available.map(t => (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={t === (passage?.translation ?? translation)}
                          onClick={() => chooseTranslation(t)}
                          className={`h-9 rounded-md px-2.5 text-[13px] font-medium tracking-[0.04em] ${t === (passage?.translation ?? translation) ? 'bg-r-seg text-r-ink' : 'text-r-ink-2 hover:text-r-ink'}`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  ) : undefined
                )}
                {verseLines.length === 0 ? (
                  <p className="font-r-sans text-[15px] text-r-ink-2">
                    The text of {devotional.scripture} isn’t available here yet.{' '}
                    <button type="button" className="font-medium text-r-gold-ink underline underline-offset-4" onClick={() => lookup(devotional.scripture, devotional.title)}>
                      Open the passage
                    </button>
                  </p>
                ) : (
                  verseLines.map((line, i) => {
                    const m = line.match(/^(\d+)\s+(.*)$/);
                    return m ? (
                      <p key={i} className="r-hang r-verse !mb-[0.55em]" {...at('SCRIPTURE', i)}>
                        <span className="r-num">{m[1]}</span>
                        {rich(m[2])}
                      </p>
                    ) : (
                      <p key={i} className="font-r-sans text-[0.8em] font-medium text-r-ink-2" {...at('SCRIPTURE', i)}>{line}</p>
                    );
                  })
                )}
              </section>
            )}

            {devotional.reflectionQuestions.length > 0 && (
              <>
                <hr className="r-orn" />
                <section aria-labelledby="s-questions">
                  {sectionHead('s-questions', 'Reflect & Apply', 'REFLECTION')}
                  <ol className="m-0 list-none p-0">
                    {devotional.reflectionQuestions.map((q, i) => (
                      <li key={i} className="r-hang r-q mb-[0.9em]" {...at('REFLECTION', i)}>
                        <span className="r-num" aria-hidden="true">{i + 1}.</span>
                        {rich(q)}
                      </li>
                    ))}
                  </ol>
                </section>
              </>
            )}

            {body.length > 0 && (
              <>
                <hr className="r-orn" />
                <section aria-labelledby="s-word">
                  {sectionHead('s-word', 'Today’s Word', 'EXPOSITION')}
                  {body.map((p, i) => (
                    <p key={i} {...at('EXPOSITION', i)}>{rich(p)}</p>
                  ))}
                </section>
              </>
            )}

            {prayer.length > 0 && (
              <>
                <hr className="r-orn" />
                <section aria-labelledby="s-prayer">
                  {sectionHead('s-prayer', 'Prayer', 'PRAYER')}
                  {prayer.map((p, i) => (
                    <p key={i} className="italic" {...at('PRAYER', i)}>{rich(p)}</p>
                  ))}
                </section>
              </>
            )}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-y border-r-line py-4">
            <span className="text-[14px] text-r-ink-2">
              {streak >= 2 ? `You’ve read ${streak} days in a row.` : 'Thank you for reading today.'}
            </span>
            <div className="-mr-2.5 hidden gap-0.5 md:flex lg:hidden">
              <button type="button" className={iconButton} onClick={toggleSaved} aria-pressed={isSaved}>
                <Bookmark key={String(isSaved)} size={17} aria-hidden="true" fill={isSaved ? 'currentColor' : 'none'} className={isSaved ? 'r-bump' : ''} /> {isSaved ? 'Saved' : 'Save'}
              </button>
              <button type="button" className={iconButton} onClick={share}>
                <Share size={17} aria-hidden="true" /> Share
              </button>
            </div>
          </div>

          <nav aria-label="Other days" className="mt-6 flex flex-wrap justify-between gap-4">
            {older ? (
              <Link href={hrefFor(older.id)} className="group flex flex-[1_1_240px] flex-col gap-1 py-3 text-r-ink no-underline">
                <span className="text-[14px] text-r-ink-2">← {weekday(older.createdTime)}</span>
                <span className="font-r-serif text-[18px] group-hover:underline group-hover:underline-offset-4">{older.title}</span>
              </Link>
            ) : (
              <span className="flex-[1_1_240px]" />
            )}
            {newer ? (
              <Link href={hrefFor(newer.id)} className="group flex flex-[1_1_240px] flex-col gap-1 py-3 text-right text-r-ink no-underline">
                <span className="text-[14px] text-r-ink-2">{weekday(newer.createdTime)} →</span>
                <span className="font-r-serif text-[18px] group-hover:underline group-hover:underline-offset-4">{newer.title}</span>
              </Link>
            ) : todayPending ? (
              <Link href="/" className="group flex flex-[1_1_240px] flex-col gap-1 py-3 text-right text-r-ink no-underline">
                <span className="text-[14px] text-r-ink-2">Today →</span>
                <span className="font-r-serif text-[18px] italic text-r-ink-2 group-hover:underline group-hover:underline-offset-4">Not posted yet</span>
              </Link>
            ) : (
              <div className="flex flex-[1_1_240px] flex-col gap-1 py-3 text-right">
                <span className="text-[14px] text-r-ink-2">Tomorrow</span>
                <span className="font-r-serif text-[18px] italic text-r-ink-2">Arrives in the morning</span>
              </div>
            )}
          </nav>

          {devotional.permalinkUrl && (
            <p className="mt-6 text-[14px] text-r-ink-2">
              <a href={devotional.permalinkUrl} target="_blank" rel="noreferrer" className="text-r-ink-2 underline underline-offset-4 hover:text-r-ink">
                See the original post on Facebook
              </a>
            </p>
          )}
        </article>
      </div>
      <SelectionMenu onHighlight={addHighlight} onShare={shareQuote} title={devotional.title} />
      <ShareSheet target={shareTarget} onClose={() => setShareTarget(null)} />
    </ReaderShell>
  );
}

function ListenGlyph({ playing }: { playing: boolean }) {
  return playing ? (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
  ) : (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
  );
}

/** The reading page for one devotional, with narration when it has audio. */
export default function Reader(props: ReaderProps) {
  return (
    <ReaderProviders>
      <AudioPlayerProvider devotionalId={props.devotional.id}>
        <ReaderBody {...props} />
      </AudioPlayerProvider>
    </ReaderProviders>
  );
}
