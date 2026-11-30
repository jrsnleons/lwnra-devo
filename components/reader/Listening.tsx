"use client";

import React, { useEffect, useRef } from 'react';
import { AudioLines, Pause, Play, RotateCcw, ScrollText, SkipBack, SkipForward, X } from 'lucide-react';
import { useAudioPlayer } from '@/components/audio/AudioPlayerProvider';
import SpeedControl from '@/components/audio/SpeedControl';
import { reportVisit } from './storage';
import { track } from '@/lib/analytics/client';

export const SECTION_LABELS: Record<string, string> = {
  INTRO: 'Introduction',
  SCRIPTURE: 'The Passage',
  REFLECTION: 'Reflect & Apply',
  EXPOSITION: 'Today’s Word',
  PRAYER: 'Prayer',
  OUTRO: 'Closing',
};

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function spoken(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} minute${m === 1 ? '' : 's'} ${s % 60} seconds` : `${s} seconds`;
}

/** Where playback is across all sections, not just the current one. */
export function useOverallPosition() {
  const { sections, currentSectionIndex, currentTime, totalDuration } = useAudioPlayer();
  const before = sections.slice(0, currentSectionIndex).reduce((t, s) => t + (s.duration || 0), 0);
  return { position: before + currentTime, total: totalDuration };
}

/** "Listen · 6:12" in the header and under the title. Starts or pauses narration. */
export function ListenButton({ className, compact = false }: { className: string; compact?: boolean }) {
  const { hasAudio, isPlaying, play, pause, totalDuration, resumeAt } = useAudioPlayer();
  if (!hasAudio) return null;
  const resuming = !isPlaying && resumeAt !== null;
  return (
    <button type="button" onClick={isPlaying ? pause : play} className={className} aria-pressed={isPlaying}>
      {isPlaying ? <Pause size={compact ? 22 : 16} aria-hidden="true" fill="currentColor" /> : <Play size={compact ? 22 : 16} aria-hidden="true" fill="currentColor" />}
      <span>
        {isPlaying ? 'Pause' : resuming ? 'Resume' : 'Listen'}
        {!compact && resuming && <span className="tnum"> · {clock(resumeAt)}</span>}
        {!compact && !resuming && totalDuration > 0 && <span className="tnum"> · {clock(totalDuration)}</span>}
      </span>
    </button>
  );
}

const roundBtn = 'flex h-11 w-11 flex-none items-center justify-center rounded-lg hover:bg-r-wash disabled:text-r-line-2 disabled:hover:bg-transparent';

/**
 * The player once someone presses Listen. On phones and tablets it floats
 * above the action bar; on wide screens the page docks it in the right rail
 * (`docked`), where it replaces the Listen button instead of repeating it.
 */
export function NowPlaying({ onClose, docked = false }: { onClose: () => void; docked?: boolean }) {
  const {
    hasAudio,
    hasInteracted,
    isPlaying,
    play,
    pause,
    sections,
    currentSectionIndex,
    currentTime,
    seek,
    skipBackward,
    nextSection,
    prevSection,
    toggleFullPlayer,
    errorMessage,
    clearError,
  } = useAudioPlayer();

  useEffect(() => {
    if (isPlaying) reportVisit('listen');
  }, [isPlaying]);

  // One "started listening" per devotional per page, not per pause/resume.
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    const id = document.querySelector<HTMLElement>('[data-devotional-id]')?.dataset.devotionalId ?? null;
    if (isPlaying && id && startedFor.current !== id) {
      startedFor.current = id;
      track('audio_start', { devotionalId: id });
    }
  }, [isPlaying]);

  const { position, total } = useOverallPosition();

  if (!hasAudio || !hasInteracted) return null;

  const section = sections[currentSectionIndex];
  const sectionLength = section?.duration || 0;
  const partName = SECTION_LABELS[section?.section] ?? 'this part';
  const isFirst = currentSectionIndex === 0;
  const isLast = currentSectionIndex >= sections.length - 1;

  const playBtn = (
    <button
      type="button"
      onClick={isPlaying ? pause : play}
      aria-label={isPlaying ? 'Pause' : 'Play'}
      className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-r-gold text-r-on-gold"
    >
      {isPlaying ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" className="ml-0.5" />}
    </button>
  );
  const prevBtn = (
    <button type="button" onClick={prevSection} aria-label={isFirst ? 'Back to the start' : 'Previous part'} className={roundBtn}>
      <SkipBack size={19} aria-hidden="true" />
    </button>
  );
  const nextBtn = (
    <button type="button" onClick={nextSection} disabled={isLast} aria-label="Next part" className={roundBtn}>
      <SkipForward size={19} aria-hidden="true" />
    </button>
  );
  const backBtn = (
    <button type="button" onClick={skipBackward} aria-label="Back 15 seconds" className={roundBtn}>
      <RotateCcw size={20} aria-hidden="true" />
    </button>
  );
  const readBtn = (
    <button type="button" onClick={toggleFullPlayer} aria-label="Read along" className={roundBtn}>
      <ScrollText size={20} aria-hidden="true" />
    </button>
  );
  const closeBtn = (
    <button
      type="button"
      onClick={() => {
        pause();
        onClose();
      }}
      aria-label="Stop and close the player"
      className={`${roundBtn} -mr-1 text-r-ink-2 hover:text-r-ink`}
    >
      <X size={20} aria-hidden="true" />
    </button>
  );
  const title = (
    <div className="ml-1 flex min-w-0 flex-1 flex-col">
      <span className="truncate text-[15px] font-medium">{partName === 'this part' ? 'Narration' : partName}</span>
      <span className="tnum text-[13px] text-r-ink-2">{clock(position)} of {clock(total)}</span>
    </div>
  );
  // Fractional steps: with whole seconds the thumb jumped a long way on a short part.
  const slider = (
    <>
      <label className="sr-only" htmlFor={docked ? 'np-seek-dock' : 'np-seek'}>Position in {partName}</label>
      <input
        id={docked ? 'np-seek-dock' : 'np-seek'}
        type="range"
        min={0}
        max={Math.max(1, sectionLength)}
        step="any"
        value={Math.min(currentTime, Math.max(1, sectionLength))}
        onChange={e => seek(Number(e.target.value))}
        aria-valuetext={`${spoken(currentTime)} of ${spoken(sectionLength)}`}
        className="r-range h-4 w-full min-w-0 flex-1 cursor-pointer"
        style={{ '--p': `${sectionLength ? Math.min(100, (currentTime / sectionLength) * 100) : 0}%` } as React.CSSProperties}
      />
    </>
  );
  const error = errorMessage ? (
    <div className="flex items-center gap-3">
      <p className="flex-1 text-[14px] text-r-ink">The narration couldn’t play on this device. Check your connection and try again.</p>
      <button type="button" onClick={() => { clearError(); play(); }} className="h-10 rounded-lg px-3 text-[14px] font-medium text-r-ink hover:bg-r-wash">Try again</button>
    </div>
  ) : null;

  if (docked) {
    return (
      <section aria-label="Now playing" className="flex flex-col gap-2 rounded-xl border border-r-line bg-r-raised px-3 py-3">
        {error}
        <div className="flex items-center gap-2">
          {playBtn}
          {title}
          {closeBtn}
        </div>
        {slider}
        <div className="-mx-1 flex items-center justify-between">
          {prevBtn}
          {backBtn}
          <SpeedControl />
          {readBtn}
          {nextBtn}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Now playing"
      className="r-toast fixed inset-x-2 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-1.5 rounded-xl border border-r-line bg-r-raised px-3.5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.12)] md:inset-x-auto md:bottom-6 md:left-1/2 md:w-[min(640px,calc(100%-48px))] md:-translate-x-1/2"
    >
      {error}
      <div className="flex items-center gap-2">
        {playBtn}
        {title}
        <span className="hidden sm:block">{backBtn}</span>
        <SpeedControl />
        {readBtn}
        {closeBtn}
      </div>
      <div className="-mx-1.5 flex items-center gap-1">
        {prevBtn}
        {slider}
        {nextBtn}
      </div>
    </section>
  );
}

/** Small marker shown beside a section heading while the narration reads it. */
export function NowReadingTag() {
  return (
    <span className="inline-flex items-center gap-1.5 font-r-sans text-[13px] font-medium text-r-gold-ink">
      <AudioLines size={14} aria-hidden="true" /> Now reading
    </span>
  );
}
