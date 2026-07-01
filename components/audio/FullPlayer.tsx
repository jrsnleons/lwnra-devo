"use client";

import React from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import SentenceScroller from './SentenceScroller';
import { X, Play, Pause, SkipForward, SkipBack, ChevronDown, Sparkles } from 'lucide-react';

export default function FullPlayer() {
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

  return (
    <div className="fixed inset-0 z-50 bg-[#0e0c0a] text-[#f0e8d8] flex flex-col font-sans select-none animate-slide-up">
      {/* Top Header */}
      <header className="h-16 px-6 flex items-center justify-between border-b border-neutral-900 bg-black/40">
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-neutral-800 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <ChevronDown size={22} />
        </button>
        <div className="text-center min-w-0">
          <h2 className="text-xs uppercase tracking-widest text-[#c9a96e] font-semibold">
            Audio Narration
          </h2>
          <p className="text-[10px] text-neutral-500 font-sans mt-0.5 flex items-center justify-center gap-1">
            <Sparkles size={9} /> Voice: {voiceName}
          </p>
        </div>
        <button
          onClick={toggleFullPlayer}
          className="p-1 hover:bg-neutral-800 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>
      </header>

      {/* Section navigation tabs */}
      <div className="bg-black/20 py-3.5 px-4 overflow-x-auto scrollbar-none flex justify-start sm:justify-center gap-2 border-b border-neutral-900/50">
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
                  ? 'bg-neutral-900/50 text-[#d8d0c0] border-neutral-800/80 hover:border-neutral-700'
                  : 'bg-neutral-950/20 text-neutral-700 border-transparent opacity-30 cursor-not-allowed'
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
      <footer className="bg-black/50 border-t border-neutral-900 p-6 sm:p-8 space-y-6 flex-shrink-0">
        {/* Progress Bar & Timestamps */}
        <div className="space-y-2">
          {/* Slider bar */}
          <div
            className="relative h-1.5 w-full bg-neutral-800 rounded-full cursor-pointer group"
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
              className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-[#f0e8d8] rounded-full shadow border-2 border-black scale-0 group-hover:scale-100 transition-transform"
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
              className="bg-transparent text-neutral-400 hover:text-white font-sans text-[11px] font-bold border-none focus:outline-none cursor-pointer"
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
              className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors cursor-pointer"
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
              className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors cursor-pointer"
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
