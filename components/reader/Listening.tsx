"use client";

import React, { useEffect } from 'react';
import { AudioLines, Pause, Play, RotateCcw, ScrollText, X } from 'lucide-react';
import { useAudioPlayer } from '@/components/audio/AudioPlayerProvider';
import { reportVisit } from './storage';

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

const SPEEDS = [1, 1.25, 1.5, 0.75];

/** Where playback is across all sections, not just the current one. */
export function useOverallPosition() {
  const { sections, currentSectionIndex, currentTime, totalDuration } = useAudioPlayer();
  const before = sections.slice(0, currentSectionIndex).reduce((t, s) => t + (s.duration || 0), 0);
  return { position: before + currentTime, total: totalDuration };
}

/** "Listen · 6:12" in the header and under the title. Starts or pauses narration. */
export function ListenButton({ className, compact = false }: { className: string; compact?: boolean }) {
  const { hasAudio, isPlaying, play, pause, totalDuration } = useAudioPlayer();
  if (!hasAudio) return null;
  return (
    <button type="button" onClick={isPlaying ? pause : play} className={className} aria-pressed={isPlaying}>
      {isPlaying ? <Pause size={compact ? 22 : 16} aria-hidden="true" fill="currentColor" /> : <Play size={compact ? 22 : 16} aria-hidden="true" fill="currentColor" />}
      <span>
        {isPlaying ? 'Pause' : 'Listen'}
        {totalDuration > 0 && !compact && <span className="tnum"> · {clock(totalDuration)}</span>}
      </span>
    </button>
  );
}

/**
 * The player once someone presses Listen: docked above the phone action bar,
 * floating at the bottom of the column on wide screens.
 */
export function NowPlaying({ onClose }: { onClose: () => void }) {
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
    playbackRate,
    setSpeed,
    toggleFullPlayer,
    errorMessage,
    clearError,
  } = useAudioPlayer();

  useEffect(() => {
    if (isPlaying) reportVisit('listen');
  }, [isPlaying]);

  const { position, total } = useOverallPosition();

  if (!hasAudio || !hasInteracted) return null;

  const section = sections[currentSectionIndex];
  const sectionLength = section?.duration || 0;
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(playbackRate) + 1) % SPEEDS.length] ?? 1;

  return (
    <section
      aria-label="Now playing"
      className="r-toast fixed inset-x-2 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2.5 rounded-xl border border-r-rule bg-r-raised px-3.5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.12)] md:inset-x-auto md:bottom-6 md:left-1/2 md:w-[min(640px,calc(100%-48px))] md:-translate-x-1/2"
    >
      {errorMessage ? (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-[14px] text-r-ink">The narration couldn’t play on this device. Check your connection and try again.</p>
          <button type="button" onClick={() => { clearError(); play(); }} className="h-10 rounded-lg px-3 text-[14px] font-medium text-r-ink hover:bg-r-wash">Try again</button>
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={isPlaying ? pause : play}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-r-gold text-r-on-gold"
        >
          {isPlaying ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" className="ml-0.5" />}
        </button>
        <div className="ml-1 flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium">{SECTION_LABELS[section?.section] ?? 'Narration'}</span>
          <span className="tnum text-[13px] text-r-ink-2">{clock(position)} of {clock(total)}</span>
        </div>
        <button type="button" onClick={skipBackward} aria-label="Back 15 seconds" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-r-wash">
          <RotateCcw size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setSpeed(nextSpeed)}
          aria-label={`Playback speed ${playbackRate} times. Change to ${nextSpeed} times.`}
          className="tnum flex h-11 min-w-11 items-center justify-center rounded-lg px-1.5 text-[14px] font-medium hover:bg-r-wash"
        >
          {playbackRate}×
        </button>
        <button type="button" onClick={toggleFullPlayer} aria-label="Read along" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-r-wash">
          <ScrollText size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            pause();
            onClose();
          }}
          aria-label="Stop and close the player"
          className="-mr-1 flex h-11 w-11 items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <label className="sr-only" htmlFor="np-seek">Position in {SECTION_LABELS[section?.section] ?? 'this part'}</label>
      <input
        id="np-seek"
        type="range"
        min={0}
        max={Math.max(1, Math.floor(sectionLength))}
        step={1}
        value={Math.min(Math.floor(currentTime), Math.floor(sectionLength))}
        onChange={e => seek(Number(e.target.value))}
        aria-valuetext={`${spoken(currentTime)} of ${spoken(sectionLength)}`}
        className="r-range h-4 w-full cursor-pointer"
        style={{ '--p': `${sectionLength ? Math.min(100, (currentTime / sectionLength) * 100) : 0}%` } as React.CSSProperties}
      />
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
