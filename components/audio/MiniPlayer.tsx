"use client";

import React, { useState, useEffect } from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import { Play, Pause, Maximize2, Headphones } from 'lucide-react';

export default function MiniPlayer() {
  const {
    isPlaying,
    currentSectionIndex,
    sections,
    currentTime,
    hasAudio,
    isLoading,
    isFullPlayerOpen,
    play,
    pause,
    toggleFullPlayer,
    hasInteracted,
  } = useAudioPlayer();

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // If loading, no audio, or the full player sidebar is already open, hide the mini player/floating pill
  if (isLoading || !hasAudio || isFullPlayerOpen) return null;

  // For mobile, hide the audio player until the user clicks listen
  if (isMobile && !hasInteracted) return null;

  const currentSection = sections[currentSectionIndex];
  const sectionDuration = currentSection?.duration || 1;
  const progressPct = (currentTime / sectionDuration) * 100;

  const sectionLabels: Record<string, string> = {
    INTRO: 'Introduction',
    SCRIPTURE: 'Scripture reading',
    REFLECTION: 'Reflection questions',
    EXPOSITION: 'Devotional exposition',
    PRAYER: 'Closing prayer',
    OUTRO: 'Closing words',
  };

  const currentLabel = currentSection ? (sectionLabels[currentSection.section] || currentSection.section) : 'Devotional Narration';

  return (
    <>
      {/* ────────────────── MOBILE MINI PLAYER (Bottom bar) ────────────────── */}
      {/* Safe-area padding keeps controls above the iOS home indicator in PWA
          standalone mode; the 64px content row sits on top of that inset. */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 bg-[#faf8f4]/95 dark:bg-[#141310]/95 border-t border-[#e8e3da] dark:border-[#2a2520] px-4 sm:px-6 select-none shadow-[0_-5px_15px_rgba(0,0,0,0.1)] dark:shadow-[0_-5px_15px_rgba(0,0,0,0.5)] lg:hidden transition-colors duration-300"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Progress Track */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#e8e3da] dark:bg-[#2a2520]">
          <div
            className="bg-[#c9a96e] h-0.5 transition-all duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="h-16 flex items-center justify-between gap-3">
          {/* Left info click triggers slide drawer */}
          <button
            onClick={toggleFullPlayer}
            className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-90 transition-opacity cursor-pointer border-none bg-transparent"
          >
            <div className="w-9 h-9 rounded-sm bg-[#c9a96e]/10 border border-[#c9a96e]/30 flex items-center justify-center text-[#c9a96e] flex-shrink-0 animate-pulse">
              <Headphones size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] tracking-wider uppercase font-sans text-[#8a7f72] dark:text-[#a49888] font-semibold leading-none">
                Now Playing
              </p>
              <p className="text-xs font-serif text-[#3a3530] dark:text-[#f5f0e8] mt-1.5 font-medium truncate">
                {currentLabel}
              </p>
            </div>
          </button>

          {/* Right controls — 44px minimum tap targets (Apple HIG / WCAG 2.5.5).
              shrink-0 stops flexbox from squeezing the buttons thin when the
              Now Playing label is long. */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={isPlaying ? pause : play}
              className="w-11 h-11 shrink-0 rounded-sm bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95 border-none"
              title={isPlaying ? 'Pause' : 'Play Narration'}
            >
              {isPlaying ? <Pause size={16} fill="black" /> : <Play size={16} fill="black" className="ml-0.5" />}
            </button>
            <button
              onClick={toggleFullPlayer}
              className="w-11 h-11 shrink-0 rounded-sm hover:bg-[#c9a96e]/10 text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] flex items-center justify-center transition-colors cursor-pointer border-none bg-transparent"
              title="Open Full Player"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ────────────────── DESKTOP MINI PLAYER (Floating Card) ────────────────── */}
      <div 
        className="hidden lg:flex fixed bottom-6 right-6 z-40 w-64 h-14 rounded-sm bg-[#faf8f4]/95 dark:bg-[#141310]/95 border border-[#e8e3da] dark:border-[#2a2520] shadow-[0_4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)] items-center justify-between px-3 select-none transition-all duration-300 hover:shadow-xl hover:scale-[1.02]"
      >
        {/* Clickable info to expand player */}
        <div 
          onClick={toggleFullPlayer}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
        >
          <div className="w-7 h-7 rounded-sm bg-[#c9a96e]/10 border border-[#c9a96e]/30 flex items-center justify-center text-[#c9a96e] flex-shrink-0">
            <Headphones size={13} className={isPlaying ? 'animate-bounce' : ''} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-wider uppercase font-sans text-[#8a7f72] dark:text-[#a49888] font-semibold leading-none">
              {isPlaying ? 'Listening' : 'Paused'}
            </p>
            <p className="text-[11px] font-serif text-[#3a3530] dark:text-[#f5f0e8] mt-1 font-medium truncate">
              {currentLabel}
            </p>
          </div>
        </div>

        {/* Small Play/Pause Trigger */}
        <button
          onClick={isPlaying ? pause : play}
          className="w-8 h-8 rounded-sm bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center flex-shrink-0 cursor-pointer shadow-sm hover:scale-105 active:scale-95 border-none"
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause size={12} fill="black" /> : <Play size={12} fill="black" className="ml-0.5" />}
        </button>
      </div>
    </>
  );
}
