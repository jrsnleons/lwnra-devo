"use client";

import React from 'react';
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
    play,
    pause,
    toggleFullPlayer,
  } = useAudioPlayer();

  if (isLoading || !hasAudio) return null;

  const currentSection = sections[currentSectionIndex];
  const sectionDuration = currentSection?.duration || 1;
  const progressPct = (currentTime / sectionDuration) * 100;

  const sectionLabels: Record<string, string> = {
    INTRO: 'Introduction',
    SCRIPTURE: 'Scripture reading',
    REFLECTION: 'Time of reflection',
    EXPOSITION: 'Devotional exposition',
    PRAYER: 'Closing prayer',
    OUTRO: 'Closing words',
  };

  const currentLabel = currentSection ? (sectionLabels[currentSection.section] || currentSection.section) : 'Devotional Narration';

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-black/90 backdrop-blur-md border-t border-[#c9a96e]/20 h-16 px-4 sm:px-6 flex flex-col justify-between select-none shadow-[0_-5px_15px_rgba(0,0,0,0.5)]">
      {/* Progress Track */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-neutral-800">
        <div
          className="bg-gradient-to-r from-[#c9a96e]/80 to-[#c9a96e] h-0.5 transition-all duration-75"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex-1 flex items-center justify-between">
        {/* Left: Info */}
        <button
          onClick={toggleFullPlayer}
          className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 transition-opacity cursor-pointer"
        >
          <div className="w-9 h-9 rounded bg-[#c9a96e]/10 border border-[#c9a96e]/30 flex items-center justify-center text-[#c9a96e] flex-shrink-0 animate-pulse">
            <Headphones size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] tracking-wider uppercase font-sans text-neutral-400 font-semibold leading-none">
              Now Playing
            </p>
            <p className="text-xs font-serif text-[#f0e8d8] mt-1 font-medium truncate">
              {currentLabel}
            </p>
          </div>
        </button>

        {/* Center/Right: Play and Expand */}
        <div className="flex items-center gap-3">
          {/* Play/Pause Button */}
          <button
            onClick={isPlaying ? pause : play}
            className="w-10 h-10 rounded-full bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95"
            title={isPlaying ? 'Pause' : 'Play Narration'}
          >
            {isPlaying ? <Pause size={16} fill="black" /> : <Play size={16} fill="black" className="ml-0.5" />}
          </button>

          {/* Expand Button */}
          <button
            onClick={toggleFullPlayer}
            className="w-8 h-8 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-[#f0e8d8] flex items-center justify-center transition-colors cursor-pointer"
            title="Open Full Player & Lyrics"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
