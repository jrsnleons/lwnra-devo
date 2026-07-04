"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import SentenceScroller from './SentenceScroller';
import { X, Play, Pause, SkipForward, SkipBack, ChevronDown } from 'lucide-react';

interface FullPlayerProps {
  fontTheme?: 'serif' | 'sans';
  onVisibilityChange?: (open: boolean) => void;
}

export default function FullPlayer({ fontTheme = 'serif', onVisibilityChange }: FullPlayerProps) {
  const {
    isPlaying,
    currentSectionIndex,
    currentSentenceIndex,
    sections,
    currentTime,
    playbackRate,
    isFullPlayerOpen,
    voiceName,
    play,
    pause,
    seek,
    setSection,
    setSpeed,
    toggleFullPlayer,
    skipForward,
    skipBackward,
    errorMessage,
    clearError,
  } = useAudioPlayer();

  const [isVisible, setIsVisible] = useState(false);

  // Scrubbing state — while dragging we show a live preview position and only
  // commit the final seek on pointer-up, so the progress fill doesn't fight the
  // audio's own currentTime updates mid-drag.
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubRatio, setScrubRatio] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  // Sync visibility with parent wrapper to coordinate container sliding padding
  useEffect(() => {
    if (onVisibilityChange) {
      onVisibilityChange(isFullPlayerOpen);
    }
  }, [isFullPlayerOpen, onVisibilityChange]);

  // Trigger animation state on mount/unmount of visibility
  useEffect(() => {
    if (isFullPlayerOpen) {
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [isFullPlayerOpen]);

  if (!isFullPlayerOpen) return null;

  const currentSection = sections[currentSectionIndex];
  const sectionDuration = currentSection?.duration || 1;
  const livePct = (currentTime / sectionDuration) * 100;
  const progressPct = isScrubbing ? scrubRatio * 100 : livePct;

  const formatTime = (time: number) => {
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Convert a pointer x-position to a 0-1 ratio along the progress bar
  const ratioFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(1, ratio));
  };

  // Pointer-based scrubbing works for mouse, touch, and pen uniformly.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    setScrubRatio(ratioFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    setScrubRatio(ratioFromClientX(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    const ratio = ratioFromClientX(e.clientX);
    seek(ratio * sectionDuration);
    setIsScrubbing(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const sectionPills = [
    { name: 'INTRO', label: 'Intro' },
    { name: 'SCRIPTURE', label: 'Scripture' },
    { name: 'REFLECTION', label: 'Reflection' },
    { name: 'EXPOSITION', label: 'Exposition' },
    { name: 'PRAYER', label: 'Prayer' },
    { name: 'OUTRO', label: 'Outro' },
  ];

  // Theme is driven purely by the `.dark` class on <html> via Tailwind `dark:`
  // variants — identical mechanism to MiniPlayer and the rest of the app, so the
  // player inherits the global .theme-transition color fade and never desyncs.
  // Tokens (DESIGN.md):
  //   Panel bg    #faf8f4 / #0c0b09    Bars  #ffffff / #141310
  //   Border      #e8e3da / #2a2520    Muted #8a7f72 / #a49888
  //   Accent gold #c9a96e

  // Slide bottom-up on mobile, right-to-left on desktop, with fade-in
  const animClasses = isVisible
    ? 'translate-y-0 lg:translate-x-0 opacity-100'
    : 'translate-y-full lg:translate-y-0 lg:translate-x-full opacity-0';

  return (
    <div
      className={`fixed inset-0 lg:left-auto lg:right-0 lg:w-96 lg:h-screen lg:border-l z-50 flex flex-col select-none transition-transform duration-300 ease-out shadow-2xl bg-[#faf8f4] dark:bg-[#0c0b09] text-[#3a3530] dark:text-[#f5f0e8] border-[#e8e3da] dark:border-[#2a2520] ${animClasses} ${fontTheme === 'serif' ? 'font-serif' : 'font-sans'}`}
    >
      {/* Top Header */}
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-[#e8e3da] dark:border-[#2a2520] bg-white/95 dark:bg-[#141310]/95 backdrop-blur-sm">
        {/* Close control — chevron (minimize) on mobile, X on desktop. One per
            viewport avoids the redundant double close button. */}
        <button
          onClick={toggleFullPlayer}
          className="lg:hidden w-11 h-11 -ml-2 flex items-center justify-center hover:bg-[#c9a96e]/10 rounded-sm text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] transition-colors cursor-pointer"
          title="Minimize player"
        >
          <ChevronDown size={22} />
        </button>
        {/* Spacer to keep the title centered on desktop where the left control is hidden */}
        <div className="hidden lg:block w-11" />

        <div className="text-center min-w-0">
          <h2 className="text-xs uppercase tracking-widest text-[#c9a96e] font-semibold font-sans">
            Audio Narration
          </h2>
          <p className="text-[10px] text-[#8a7f72] dark:text-[#a49888] font-sans mt-0.5">
            Voice: {voiceName}
          </p>
        </div>

        <button
          onClick={toggleFullPlayer}
          className="w-11 h-11 -mr-2 flex items-center justify-center hover:bg-[#c9a96e]/10 rounded-sm text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] transition-colors cursor-pointer"
          title="Close player"
        >
          <X size={20} />
        </button>
      </header>

      {/* Playback error banner — surfaces the real iOS failure reason on-screen
          (MediaError code or play() rejection) since phones have no console. */}
      {errorMessage && (
        <div className="px-4 py-2.5 bg-red-500/10 border-b border-red-500/30 flex items-start gap-2">
          <p className="flex-1 text-[11px] leading-snug font-mono text-red-600 dark:text-red-400 break-words">
            {errorMessage}
          </p>
          <button
            onClick={clearError}
            className="shrink-0 w-6 h-6 flex items-center justify-center rounded-sm text-red-500 hover:bg-red-500/10 cursor-pointer"
            title="Dismiss"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Section navigation tabs — right-edge fade hints at horizontal overflow */}
      <div className="relative border-b border-[#e8e3da] dark:border-[#2a2520]">
        <div className="py-3.5 px-4 overflow-x-auto scrollbar-none flex justify-start gap-2">
          {sectionPills.map((pill, idx) => {
            const matchingData = sections.find((s) => s.section === pill.name);
            const isAvailable = !!matchingData;
            const isActive = idx === currentSectionIndex;

            return (
              <button
                key={pill.name}
                disabled={!isAvailable}
                onClick={() => setSection(idx)}
                className={`px-3 py-2 rounded-sm text-xs font-sans tracking-wide font-medium whitespace-nowrap transition-all border border-solid cursor-pointer ${
                  isActive
                    ? 'bg-[#c9a96e] text-black border-transparent font-semibold shadow-md'
                    : isAvailable
                    ? 'bg-white dark:bg-[#141310] text-[#3a3530] dark:text-[#f5f0e8] border-[#e8e3da] dark:border-[#2a2520] hover:border-[#c9a96e]/30'
                    : 'bg-transparent text-[#8a7f72] dark:text-[#a49888] border-transparent opacity-20 cursor-not-allowed'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
        {/* Fade gradient signalling more pills to the right */}
        <div className="pointer-events-none absolute top-0 right-0 h-full w-8 bg-gradient-to-l from-[#faf8f4] dark:from-[#0c0b09] to-transparent" />
      </div>

      {/* Center: Lyrics Sentence Scroller */}
      <SentenceScroller
        sentences={currentSection?.sentences || []}
        currentSentenceIndex={currentSentenceIndex}
        currentTime={currentTime}
        onSentenceClick={(time) => seek(time)}
      />

      {/* Bottom Controls Panel — safe-area padding keeps controls clear of the
          iOS home indicator in PWA standalone mode. */}
      <footer
        className="border-t px-6 pt-6 sm:px-8 sm:pt-8 space-y-5 flex-shrink-0 border-[#e8e3da] dark:border-[#2a2520] bg-white/95 dark:bg-[#141310]/95 backdrop-blur-sm"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
      >
        {/* Progress Bar & Timestamps */}
        <div className="space-y-2">
          {/* Scrub track — the tall padded wrapper is the pointer target (easy to
              grab on touch) while the visible bar stays thin. */}
          <div
            ref={barRef}
            className="relative py-3 -my-3 cursor-pointer group touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <div className="relative h-1.5 w-full rounded-sm bg-[#e8e3da] dark:bg-[#2a2520]">
              <div
                className={`absolute left-0 top-0 h-full bg-[#c9a96e] rounded-sm ${isScrubbing ? '' : 'group-hover:bg-[#b0925c] transition-colors'}`}
                style={{ width: `${progressPct}%` }}
              />
              {/* Grab dot — always visible (touch has no hover), grows while
                  hovering or actively scrubbing. */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-sm shadow border-2 transition-transform bg-[#3a3530] border-[#faf8f4] dark:bg-[#f5f0e8] dark:border-[#0c0b09] ${isScrubbing ? 'scale-125' : 'scale-100 group-hover:scale-110'}`}
                style={{ left: `calc(${progressPct}% - 7px)` }}
              />
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-[#8a7f72] dark:text-[#a49888] font-mono">
            <span>{formatTime(isScrubbing ? scrubRatio * sectionDuration : currentTime)}</span>
            <span>{formatTime(sectionDuration)}</span>
          </div>
        </div>

        {/* Action Controls — 3-column grid keeps the transport truly centered
            regardless of the speed control's width. */}
        <div className="grid grid-cols-3 items-center max-w-sm mx-auto pt-1">
          {/* Speed Control (left) */}
          <div className="flex items-center justify-self-start">
            <select
              value={playbackRate}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="bg-transparent font-sans text-[11px] font-bold border-none focus:outline-none cursor-pointer text-[#8a7f72] dark:text-[#a49888] py-2"
            >
              <option value="0.8">0.8x</option>
              <option value="1">1.0x</option>
              <option value="1.2">1.2x</option>
              <option value="1.5">1.5x</option>
            </select>
          </div>

          {/* Transport (center) */}
          <div className="flex items-center justify-center gap-5">
            <button
              onClick={skipBackward}
              className="w-11 h-11 flex items-center justify-center rounded-sm transition-colors cursor-pointer text-[#8a7f72] dark:text-[#a49888] hover:text-[#3a3530] dark:hover:text-[#f5f0e8] hover:bg-[#c9a96e]/10"
              title="Rewind 15 seconds"
            >
              <SkipBack size={20} />
            </button>

            <button
              onClick={isPlaying ? pause : play}
              className="w-14 h-14 rounded-sm bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95 border-none"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={24} fill="black" /> : <Play size={24} fill="black" className="ml-1" />}
            </button>

            <button
              onClick={skipForward}
              className="w-11 h-11 flex items-center justify-center rounded-sm transition-colors cursor-pointer text-[#8a7f72] dark:text-[#a49888] hover:text-[#3a3530] dark:hover:text-[#f5f0e8] hover:bg-[#c9a96e]/10"
              title="Fast Forward 15 seconds"
            >
              <SkipForward size={20} />
            </button>
          </div>

          {/* Right column intentionally empty to balance the grid */}
          <div />
        </div>
      </footer>
    </div>
  );
}
