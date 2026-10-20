"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { SentenceTimestamp, WordHighlightStyle, useAudioPlayer } from './AudioPlayerProvider';
import { useMediaQuery } from '@/components/reader/useMediaQuery';

interface SentenceScrollerProps {
  sentences: SentenceTimestamp[];
  currentSentenceIndex: number;
  currentTime: number;
  onSentenceClick?: (time: number) => void;
  /** The reader's text size, so read-along grows with the page. */
  textSize?: number;
}

/** After scrolling by hand, the view waits this long before following the voice again. */
const FOLLOW_AGAIN_MS = 8000;

// Split a sentence into word / non-word tokens and mark the word being spoken.
// Words already read stay in full ink and the ones to come are softer, so the
// sentence fills in as it's read. Nothing here changes the text's metrics, so
// the line never reflows mid-sentence.
function renderWords(sent: SentenceTimestamp, currentTime: number, style: WordHighlightStyle) {
  if (style === 'off' || !sent.words || sent.words.length === 0) return sent.text;

  const showColor = style === 'color' || style === 'both';
  const showBg = style === 'background' || style === 'both';
  const tokens = sent.text.split(/([a-zA-Z0-9'’-]+)/);
  let wordIndex = 0;

  return tokens.map((token, i) => {
    if (!/[a-zA-Z0-9'’-]/.test(token)) return <span key={i}>{token}</span>;

    const timing = sent.words?.[wordIndex++];
    if (!timing) return <span key={i}>{token}</span>;

    const active = currentTime >= timing.startTime && currentTime <= timing.endTime;
    const past = currentTime > timing.endTime;

    return (
      <span
        key={i}
        className={`rounded-[3px] transition-[color,background-color] duration-200 ${active ? (showColor ? 'text-r-gold-ink' : 'text-r-ink') : past ? 'text-r-ink' : 'text-r-ink/45'}`}
        style={active && showBg ? { backgroundColor: 'var(--r-mark)', boxShadow: '0 0 0 2px var(--r-mark)' } : undefined}
      >
        {token}
      </span>
    );
  });
}

export default function SentenceScroller({ sentences, currentSentenceIndex, currentTime, onSentenceClick, textSize = 19 }: SentenceScrollerProps) {
  const { settings } = useAudioPlayer();
  const { autoScroll, lineHighlight, wordHighlight, viewMode } = settings;

  const containerRef = useRef<HTMLDivElement>(null);
  const sentenceRefs = useRef<(HTMLElement | null)[]>([]);
  // Set while the reader is looking around on their own; the view stops
  // chasing the voice until they tap "Follow" or leave it for a while.
  const [driftedAt, setDriftedAt] = useState<number | null>(null);
  const programmatic = useRef(false);

  // Paragraph view is for phones; the desktop sidebar is too narrow for it.
  const isMobile = !useMediaQuery('(min-width: 1024px)');
  const isParagraph = viewMode === 'paragraph' && isMobile;

  // Grow with the page's text size, within what fits the player.
  const size = Math.round(Math.min(30, Math.max(19, textSize * (isParagraph ? 1 : 1.12))));

  const centre = useCallback((index: number, smooth = true) => {
    const el = sentenceRefs.current[index];
    const box = containerRef.current;
    if (!el || !box) return;
    programmatic.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: el.offsetTop - box.clientHeight * (isParagraph ? 0.3 : 0.42) + el.clientHeight / 2, behavior: smooth && !reduce ? 'smooth' : 'auto' });
    window.setTimeout(() => (programmatic.current = false), 700);
  }, [isParagraph]);

  useEffect(() => {
    if (!autoScroll) return;
    if (driftedAt !== null && Date.now() - driftedAt < FOLLOW_AGAIN_MS) return;
    if (driftedAt !== null) setDriftedAt(null);
    centre(currentSentenceIndex);
  }, [currentSentenceIndex, sentences, autoScroll, isParagraph, centre, driftedAt]);

  // Opening a new part starts at its first line without a long glide.
  useEffect(() => {
    setDriftedAt(null);
    centre(currentSentenceIndex, false);
    // Only when the part changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentences]);

  const onUserScroll = () => {
    if (!programmatic.current && autoScroll) setDriftedAt(Date.now());
  };

  const follow = () => {
    setDriftedAt(null);
    centre(currentSentenceIndex);
  };

  if (!sentences || sentences.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-8 text-center font-r-sans text-[14px] text-r-ink-2">
        The words for this part aren’t available, but you can still listen.
      </div>
    );
  }

  const followButton = driftedAt !== null && autoScroll && (
    <button
      type="button"
      onClick={follow}
      className="r-toast absolute bottom-4 left-1/2 z-10 flex h-10 -translate-x-1/2 items-center gap-2 rounded-full bg-r-ink px-4 font-r-sans text-[14px] font-medium text-r-bg shadow-[0_6px_20px_rgba(0,0,0,0.18)]"
    >
      <LocateFixed size={16} aria-hidden="true" /> Follow the voice
    </button>
  );

  const scrollProps = {
    ref: containerRef,
    onWheel: onUserScroll,
    onTouchMove: onUserScroll,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) onUserScroll();
    },
  };

  // ── Paragraph view (phones) ─────────────────────────────────────────────
  // The part as one flowing passage set like the reading page.
  if (isParagraph) {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div {...scrollProps} className="relative flex-1 overflow-y-auto px-6 py-8 scrollbar-none">
          <p className="mx-auto max-w-[34rem] text-r-ink" style={{ fontSize: size, lineHeight: 1.68 }}>
            {sentences.map((sent, index) => {
              const isActive = index === currentSentenceIndex;
              return (
                <span
                  key={index}
                  ref={el => {
                    sentenceRefs.current[index] = el;
                  }}
                  onClick={() => onSentenceClick?.(sent.startTime)}
                  className={`cursor-pointer rounded-[3px] box-decoration-clone transition-colors duration-300 ${lineHighlight && isActive ? 'bg-r-now shadow-[0_0_0_3px_var(--r-now)]' : ''} ${lineHighlight && index > currentSentenceIndex ? 'text-r-ink/70' : ''}`}
                >
                  {isActive ? renderWords(sent, currentTime, wordHighlight) : sent.text}{' '}
                </span>
              );
            })}
          </p>
          <div className="h-[40vh]" aria-hidden="true" />
        </div>
        {followButton}
      </div>
    );
  }

  // ── Scroller view (default) ─────────────────────────────────────────────
  // One sentence after another, the current one in full ink at the reading
  // line, the ones around it stepping back. Left-aligned like the page.
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        {...scrollProps}
        className="relative flex-1 overflow-y-auto px-6 scrollbar-none sm:px-8"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent, #000 18%, #000 78%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 18%, #000 78%, transparent)',
        }}
      >
        <div className="h-[34vh]" aria-hidden="true" />
        <div className="mx-auto flex max-w-[34rem] flex-col gap-[0.9em]" style={{ fontSize: size }}>
          {sentences.map((sent, index) => {
            const isActive = index === currentSentenceIndex;
            const distance = Math.abs(index - currentSentenceIndex);
            const opacity = !lineHighlight || isActive ? 1 : distance === 1 ? 0.5 : distance === 2 ? 0.34 : 0.24;
            return (
              <button
                key={index}
                type="button"
                ref={el => {
                  sentenceRefs.current[index] = el;
                }}
                onClick={() => onSentenceClick?.(sent.startTime)}
                aria-current={isActive ? 'true' : undefined}
                className="block w-full cursor-pointer select-none border-none bg-transparent p-0 text-left text-r-ink transition-opacity duration-500 ease-out hover:!opacity-100 focus:outline-none focus-visible:!opacity-100"
                style={{ lineHeight: 1.5, opacity }}
              >
                {isActive ? renderWords(sent, currentTime, wordHighlight) : sent.text}
              </button>
            );
          })}
        </div>
        <div className="h-[50vh]" aria-hidden="true" />
      </div>
      {followButton}
    </div>
  );
}
