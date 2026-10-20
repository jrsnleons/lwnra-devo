"use client";

import React, { useEffect, useRef, useState } from 'react';
import { SentenceTimestamp, WordHighlightStyle, useAudioPlayer } from './AudioPlayerProvider';

interface SentenceScrollerProps {
  sentences: SentenceTimestamp[];
  currentSentenceIndex: number;
  currentTime: number;
  onSentenceClick?: (time: number) => void;
}

// Split a sentence into word / non-word tokens and colour the currently-spoken
// word per the chosen style. Reflow-free: never changes font-weight, and the
// highlight pill is drawn with box-shadow spread so it never affects layout.
function renderWords(
  sent: SentenceTimestamp,
  currentTime: number,
  style: WordHighlightStyle,
) {
  if (style === 'off' || !sent.words || sent.words.length === 0) {
    return sent.text;
  }

  const showColor = style === 'color' || style === 'both';
  const showBg = style === 'background' || style === 'both';
  const tokens = sent.text.split(/([a-zA-Z0-9'’-]+)/);
  let wordIndex = 0;

  return tokens.map((token, tokenIdx) => {
    const isWord = /[a-zA-Z0-9'’-]/.test(token);
    if (!isWord) {
      return (
        <span key={tokenIdx} className="text-r-ink-2">
          {token}
        </span>
      );
    }

    const wordTiming = sent.words?.[wordIndex];
    wordIndex++;
    if (!wordTiming) return <span key={tokenIdx}>{token}</span>;

    const isWordActive =
      currentTime >= wordTiming.startTime && currentTime <= wordTiming.endTime;
    const isWordPast = currentTime > wordTiming.endTime;

    // Read-along colouring applies whenever any word style is on: past words
    // stay full gold, upcoming words dim. The active word optionally brightens.
    const colorClass = isWordActive
      ? showColor
        ? 'text-r-gold-ink'
        : 'text-r-ink'
      : isWordPast
      ? 'text-r-ink'
      : 'text-r-ink-2';

    return (
      <span
        key={tokenIdx}
        className={`transition-colors duration-150 rounded-[4px] ${colorClass}`}
        style={
          isWordActive && showBg
            ? {
                backgroundColor: 'rgba(201,169,110,0.30)',
                boxShadow: '0 0 0 3px rgba(201,169,110,0.30)',
              }
            : undefined
        }
      >
        {token}
      </span>
    );
  });
}

export default function SentenceScroller({
  sentences,
  currentSentenceIndex,
  currentTime,
  onSentenceClick,
}: SentenceScrollerProps) {
  const { settings } = useAudioPlayer();
  const { autoScroll, lineHighlight, wordHighlight, viewMode } = settings;

  const containerRef = useRef<HTMLDivElement>(null);
  const sentenceRefs = useRef<(HTMLElement | null)[]>([]);

  // Paragraph view is mobile-only; on desktop the player is a narrow sidebar so
  // it always uses the centred scroller.
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  const isParagraph = viewMode === 'paragraph' && isMobile;

  // Centre the active line/sentence within the scroll container when auto-scroll
  // is enabled. Works for both the button (scroller) and span (paragraph) refs.
  useEffect(() => {
    if (!autoScroll) return;
    const activeRef = sentenceRefs.current[currentSentenceIndex];
    const container = containerRef.current;
    if (!activeRef || !container) return;

    const targetScrollTop =
      activeRef.offsetTop - container.clientHeight / 2 + activeRef.clientHeight / 2;
    container.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
  }, [currentSentenceIndex, sentences, autoScroll, isParagraph]);

  if (!sentences || sentences.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-r-ink-2 text-[14px]">
        No script alignment text available for sync.
      </div>
    );
  }

  // ── Paragraph view (mobile) ──────────────────────────────────────────────
  // The active section as one flowing, formatted block styled like the
  // devotional body text — serif, left-aligned, relaxed leading.
  if (isParagraph) {
    return (
      <div
        ref={containerRef}
        className="flex-1 relative overflow-y-auto px-6 py-8 scrollbar-none"
      >
        <p className="text-[18px] leading-loose text-r-ink">
          {sentences.map((sent, index) => {
            const isActive = index === currentSentenceIndex;
            return (
              <span
                key={index}
                ref={(el) => {
                  sentenceRefs.current[index] = el;
                }}
                onClick={() => onSentenceClick?.(sent.startTime)}
                className={`cursor-pointer transition-colors duration-300 rounded-[3px] ${
                  lineHighlight && isActive
                    ? 'bg-r-mark box-decoration-clone px-0.5'
                    : ''
                }`}
              >
                {isActive && wordHighlight !== 'off'
                  ? renderWords(sent, currentTime, wordHighlight)
                  : sent.text}
                {' '}
              </span>
            );
          })}
        </p>
      </div>
    );
  }

  // ── Scroller view (default) ──────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      className="flex-1 relative overflow-y-auto px-6 scrollbar-none mask-image-fade"
      style={{
        // Vertical mask fade to dim sentences near the top and bottom edges
        maskImage: 'linear-gradient(to bottom, transparent, white 25%, white 75%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, white 25%, white 75%, transparent)',
      }}
    >
      {/* Top spacer so the first sentence can scroll to centre */}
      <div className="h-[35vh]" />

      <div className="space-y-6">
        {sentences.map((sent, index) => {
          const isActive = index === currentSentenceIndex;
          const isPast = index < currentSentenceIndex;

          // Line-level emphasis is optional. When off, every line reads at a
          // calm uniform weight and only the word highlight (if any) marks
          // position.
          const lineClass = lineHighlight
            ? isActive
              ? 'text-r-ink'
              : 'text-r-ink-2'
            : 'text-r-ink';

          return (
            <button
              key={index}
              ref={(el) => {
                sentenceRefs.current[index] = el;
              }}
              onClick={() => onSentenceClick && onSentenceClick(sent.startTime)}
              className={`w-full text-center transition-all duration-500 ease-out select-none border-none bg-transparent block focus:outline-none cursor-pointer font-r-serif text-[19px] sm:text-[21px] ${lineClass}`}
              style={{ lineHeight: '1.7' }}
            >
              {isActive && wordHighlight !== 'off'
                ? renderWords(sent, currentTime, wordHighlight)
                : sent.text}
            </button>
          );
        })}
      </div>

      {/* Bottom spacer so the last sentence can scroll to centre */}
      <div className="h-[35vh]" />
    </div>
  );
}
