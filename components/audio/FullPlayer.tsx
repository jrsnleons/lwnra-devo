"use client";

import React from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import SentenceScroller from './SentenceScroller';
import { X, Play, Pause, SkipForward, SkipBack, ChevronDown, Sparkles } from 'lucide-react';

interface FullPlayerProps {
  isDark?: boolean;
  fontTheme?: 'serif' | 'sans';
}

export default function FullPlayer({ isDark = true, fontTheme = 'serif' }: FullPlayerProps) {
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
  } = useAudioPlayer();

  if (!isFullPlayerOpen) return null;

  const currentSection = sections[currentSectionIndex];
  const sectionDuration = currentSection?.duration || 1;
  const progressPct = (currentTime / sectionDuration) * 100;

  const formatTime = (time: number) => {
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const sectionPills = [
    { name: 'INTRO', label: 'Intro' },
    { name: 'SCRIPTURE', label: 'Scripture' },
    { name: 'REFLECTION', label: 'Reflection' },
    { name: 'EXPOSITION', label: 'Exposition' },
    { name: 'PRAYER', label: 'Prayer' },
    { name: 'OUTRO', label: 'Outro' },
  ];

  // Theme-aware styles
  const bgClass = isDark ? 'bg-[#14120f] text-[#e8e0d0]' : 'bg-[#faf8f4] text-[#1a1612]';
  const borderClass = isDark ? 'border-[#2a2520]/40' : 'border-[#e8e3da]/40';
  const headerBgClass = isDark ? 'bg-[#0c0b09]/40' : 'bg-[#f5f0e6]/40';
  const textMutedClass = isDark ? 'text-neutral-500' : 'text-neutral-400';
  const selectBgClass = isDark ? 'bg-[#14120f] text-neutral-400' : 'bg-[#faf8f4] text-[#1a1612]';

  return (
    <div 
      className={`fixed inset-0 lg:left-auto lg:right-0 lg:w-96 lg:h-screen lg:border-l z-50 flex flex-col select-none animate-slide-up shadow-2xl ${bgClass} ${borderClass} ${fontTheme === 'serif' ? 'font-serif' : 'font-sans'}`}
    >
      {/* Top Header */}
      <header className={`h-16 px-6 flex items-center justify-between border-b ${borderClass} ${headerBgClass}`}>
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-neutral-500/10 rounded-full text-neutral-400 hover:text-[#c9a96e] transition-colors cursor-pointer"
        >
          <ChevronDown size={22} />
        </button>
        <div className="text-center min-w-0">
          <h2 className="text-xs uppercase tracking-widest text-[#c9a96e] font-semibold font-sans">
            Audio Narration
          </h2>
          <p className="text-[10px] text-neutral-500 font-sans mt-0.5 flex items-center justify-center gap-1">
            <Sparkles size={9} /> Voice: {voiceName}
          </p>
        </div>
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-neutral-500/10 rounded-full text-neutral-400 hover:text-[#c9a96e] transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>
      </header>

      {/* Section navigation tabs */}
      <div className={`py-3.5 px-4 overflow-x-auto scrollbar-none flex justify-start gap-2 border-b ${borderClass}`}>
        {sectionPills.map((pill, idx) => {
          const matchingData = sections.find((s) => s.section === pill.name);
          const isAvailable = !!matchingData;
          const isActive = idx === currentSectionIndex;

          return (
            <button
              key={pill.name}
              disabled={!isAvailable}
              onClick={() => setSection(idx)}
              className={`px-3 py-1.5 rounded-full text-xs font-sans tracking-wide font-medium whitespace-nowrap transition-all border cursor-pointer ${
                isActive
                  ? 'bg-[#c9a96e] text-black border-transparent font-semibold shadow-md'
                  : isAvailable
                  ? isDark
                    ? 'bg-[#1c1a16] text-[#e8e0d0] border-[#2a2520] hover:border-[#c9a96e]/30'
                    : 'bg-[#faf8f4] text-[#1a1612] border-[#e8e3da] hover:border-[#c9a96e]/30'
                  : 'bg-transparent text-neutral-700 border-transparent opacity-20 cursor-not-allowed'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Center: Lyrics Sentence Scroller */}
      <SentenceScroller
        sentences={currentSection?.sentences || []}
        currentSentenceIndex={currentSentenceIndex}
        onSentenceClick={(time) => seek(time)}
      />

      {/* Bottom Controls Panel */}
      <footer className={`border-t p-6 sm:p-8 space-y-6 flex-shrink-0 ${borderClass} ${headerBgClass}`}>
        {/* Progress Bar & Timestamps */}
        <div className="space-y-2">
          {/* Slider bar */}
          <div
            className={`relative h-1.5 w-full rounded-full cursor-pointer group ${isDark ? 'bg-neutral-800' : 'bg-neutral-200'}`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = clickX / rect.width;
              seek(ratio * sectionDuration);
            }}
          >
            <div
              className="absolute left-0 top-0 h-full bg-[#c9a96e] rounded-full group-hover:bg-[#b0925c] transition-colors"
              style={{ width: `${progressPct}%` }}
            />
            {/* Grab dot */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full shadow border-2 scale-0 group-hover:scale-100 transition-transform ${
                isDark ? 'bg-[#f0e8d8] border-black' : 'bg-[#1a1612] border-white'
              }`}
              style={{ left: `calc(${progressPct}% - 7px)` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-sans text-neutral-500 font-mono">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(sectionDuration)}</span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between max-w-sm mx-auto">
          {/* Speed Control */}
          <div className="flex items-center">
            <select
              value={playbackRate}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className={`bg-transparent font-sans text-[11px] font-bold border-none focus:outline-none cursor-pointer ${selectBgClass}`}
            >
              <option value="0.8">0.8x</option>
              <option value="1">1.0x</option>
              <option value="1.2">1.2x</option>
              <option value="1.5">1.5x</option>
            </select>
          </div>

          {/* Player controls */}
          <div className="flex items-center gap-6">
            {/* Skip Backward */}
            <button
              onClick={skipBackward}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isDark ? 'text-neutral-400 hover:text-white hover:bg-neutral-800' : 'text-neutral-600 hover:text-black hover:bg-neutral-200'
              }`}
              title="Rewind 15 seconds"
            >
              <SkipBack size={20} />
            </button>

            {/* Play/Pause */}
            <button
              onClick={isPlaying ? pause : play}
              className="w-14 h-14 rounded-full bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={24} fill="black" /> : <Play size={24} fill="black" className="ml-1" />}
            </button>

            {/* Skip Forward */}
            <button
              onClick={skipForward}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isDark ? 'text-neutral-400 hover:text-white hover:bg-neutral-800' : 'text-neutral-600 hover:text-black hover:bg-neutral-200'
              }`}
              title="Fast Forward 15 seconds"
            >
              <SkipForward size={20} />
            </button>
          </div>

          {/* Filler spacer to balance speed control */}
          <div className="w-10" />
        </div>
      </footer>
    </div>
  );
}
