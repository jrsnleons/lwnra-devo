"use client";

import React, { useState, useEffect } from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import SentenceScroller from './SentenceScroller';
import { X, Play, Pause, SkipForward, SkipBack, ChevronDown, Sparkles, Volume2, Volume1, VolumeX } from 'lucide-react';

interface FullPlayerProps {
  isDark?: boolean;
  fontTheme?: 'serif' | 'sans';
  onVisibilityChange?: (open: boolean) => void;
}

export default function FullPlayer({ isDark = true, fontTheme = 'serif', onVisibilityChange }: FullPlayerProps) {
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
    volume,
    setVolume,
  } = useAudioPlayer();

  const [isVisible, setIsVisible] = useState(false);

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

  // Theme-aware styles aligned with DESIGN.md
  // Dark: Background = #0c0b09, Cards = #141310, Text = #f5f0e8, Border = #2a2520
  // Light: Background = #faf8f4, Cards = #ffffff, Text = #3a3530, Border = #e8e3da
  const bgClass = isDark ? 'bg-[#0c0b09] text-[#f5f0e8]' : 'bg-[#faf8f4] text-[#3a3530]';
  const borderClass = isDark ? 'border-[#2a2520]' : 'border-[#e8e3da]';
  const headerBgClass = isDark ? 'bg-[#141310]/95' : 'bg-[#ffffff]/95';
  const textMutedClass = isDark ? 'text-neutral-500' : 'text-neutral-400';
  const selectBgClass = isDark ? 'bg-[#0c0b09] text-neutral-400' : 'bg-[#faf8f4] text-[#3a3530]';

  // Animation transition toggles: Slide bottom-up on mobile, right-to-left on desktop, accompanied by fade-in
  const animClasses = isVisible
    ? 'translate-y-0 lg:translate-x-0 opacity-100'
    : 'translate-y-full lg:translate-y-0 lg:translate-x-full opacity-0';

  return (
    <div 
      className={`fixed inset-0 lg:left-auto lg:right-0 lg:w-96 lg:h-screen lg:border-l z-50 flex flex-col select-none transition-all duration-300 ease-out shadow-2xl ${bgClass} ${borderClass} ${animClasses} ${fontTheme === 'serif' ? 'font-serif' : 'font-sans'}`}
    >
      {/* Top Header */}
      <header className={`h-16 px-6 flex items-center justify-between border-b ${borderClass} ${headerBgClass} backdrop-blur-sm`}>
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-[#c9a96e]/10 rounded-sm text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] transition-colors cursor-pointer"
        >
          <ChevronDown size={22} />
        </button>
        <div className="text-center min-w-0">
          <h2 className="text-xs uppercase tracking-widest text-[#c9a96e] font-semibold font-sans">
            Audio Narration
          </h2>
          <p className="text-[10px] text-[#8a7f72] dark:text-[#a49888] font-sans mt-0.5 flex items-center justify-center gap-1">
            <Sparkles size={9} /> Voice: {voiceName}
          </p>
        </div>
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-[#c9a96e]/10 rounded-sm text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] transition-colors cursor-pointer"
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
              className={`px-3 py-1.5 rounded-sm text-xs font-sans tracking-wide font-medium whitespace-nowrap transition-all border border-solid cursor-pointer ${
                isActive
                  ? 'bg-[#c9a96e] text-black border-transparent font-semibold shadow-md'
                  : isAvailable
                  ? isDark
                    ? 'bg-[#141310] text-[#f5f0e8] border-[#2a2520] hover:border-[#c9a96e]/30'
                    : 'bg-[#ffffff] text-[#3a3530] border-[#e8e3da] hover:border-[#c9a96e]/30'
                  : 'bg-transparent text-[#8a7f72] dark:text-[#a49888] border-transparent opacity-20 cursor-not-allowed'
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
      <footer className={`border-t p-6 sm:p-8 space-y-5 flex-shrink-0 ${borderClass} ${headerBgClass} backdrop-blur-sm`}>
        {/* Progress Bar & Timestamps */}
        <div className="space-y-2">
          {/* Slider bar */}
          <div
            className={`relative h-1.5 w-full rounded-sm cursor-pointer group ${isDark ? 'bg-[#2a2520]' : 'bg-[#e8e3da]'}`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = clickX / rect.width;
              seek(ratio * sectionDuration);
            }}
          >
            <div
              className="absolute left-0 top-0 h-full bg-[#c9a96e] rounded-sm group-hover:bg-[#b0925c] transition-colors"
              style={{ width: `${progressPct}%` }}
            />
            {/* Grab dot */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-sm shadow border-2 scale-0 group-hover:scale-100 transition-transform ${
                isDark ? 'bg-[#f5f0e8] border-[#0c0b09]' : 'bg-[#3a3530] border-[#faf8f4]'
              }`}
              style={{ left: `calc(${progressPct}% - 7px)` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-sans text-[#8a7f72] dark:text-[#a49888] font-mono">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(sectionDuration)}</span>
          </div>
        </div>

        {/* Volume Control Row */}
        <div className="flex items-center gap-3 max-w-sm mx-auto px-2 select-none">
          <button 
            onClick={() => setVolume(volume === 0 ? 0.5 : 0)}
            className="text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] transition-colors cursor-pointer border-none bg-transparent"
            title={volume === 0 ? "Unmute" : "Mute"}
          >
            {volume === 0 ? <VolumeX size={16} /> : volume < 0.5 ? <Volume1 size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-full h-1 bg-[#e8e3da] dark:bg-[#2a2520] rounded-sm appearance-none cursor-pointer accent-[#c9a96e] hover:accent-[#b0925c] focus:outline-none"
            style={{
              background: `linear-gradient(to right, #c9a96e 0%, #c9a96e ${volume * 100}%, ${isDark ? '#2a2520' : '#e8e3da'} ${volume * 100}%, ${isDark ? '#2a2520' : '#e8e3da'} 100%)`
            }}
          />
          <span className="text-[10px] font-sans text-[#8a7f72] dark:text-[#a49888] font-mono w-8 text-right">
            {Math.round(volume * 100)}%
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between max-w-sm mx-auto pt-1">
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
              className={`p-2 rounded-sm transition-colors cursor-pointer ${
                isDark ? 'text-[#a49888] hover:text-[#f5f0e8] hover:bg-[#c9a96e]/10' : 'text-[#8a7f72] hover:text-[#3a3530] hover:bg-[#c9a96e]/10'
              }`}
              title="Rewind 15 seconds"
            >
              <SkipBack size={20} />
            </button>

            {/* Play/Pause */}
            <button
              onClick={isPlaying ? pause : play}
              className="w-14 h-14 rounded-sm bg-[#c9a96e] hover:bg-[#b0925c] text-black flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95 border-none"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={24} fill="black" /> : <Play size={24} fill="black" className="ml-1" />}
            </button>

            {/* Skip Forward */}
            <button
              onClick={skipForward}
              className={`p-2 rounded-sm transition-colors cursor-pointer ${
                isDark ? 'text-[#a49888] hover:text-[#f5f0e8] hover:bg-[#c9a96e]/10' : 'text-[#8a7f72] hover:text-[#3a3530] hover:bg-[#c9a96e]/10'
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
