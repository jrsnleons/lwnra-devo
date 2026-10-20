"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useAudioPlayer } from './AudioPlayerProvider';
import SentenceScroller from './SentenceScroller';
import SpeedControl from './SpeedControl';
import { SECTION_LABELS } from '@/components/reader/Listening';
import { X, Play, Pause, SkipForward, SkipBack, Settings2, RotateCcw, RotateCw } from 'lucide-react';
import type { AudioSettings, WordHighlightStyle } from './AudioPlayerProvider';

interface FullPlayerProps {
  fontTheme?: 'serif' | 'sans';
  /** The reader's text size; the read-along text follows it. */
  textSize?: number;
  onVisibilityChange?: (open: boolean) => void;
}

export default function FullPlayer({ fontTheme = 'serif', textSize, onVisibilityChange }: FullPlayerProps) {
  const {
    isPlaying,
    currentSectionIndex,
    currentSentenceIndex,
    sections,
    currentTime,
    isFullPlayerOpen,
    voiceName,
    play,
    pause,
    seek,
    setSection,
    toggleFullPlayer,
    skipForward,
    skipBackward,
    nextSection,
    prevSection,
    errorMessage,
    clearError,
    settings,
    updateSettings,
  } = useAudioPlayer();

  const [showSettings, setShowSettings] = useState(false);
  const pillsRef = useRef<HTMLDivElement>(null);

  // Keep the current part's tab in view as the narration moves on.
  useEffect(() => {
    if (!isFullPlayerOpen) return;
    const pill = pillsRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    pill?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [currentSectionIndex, isFullPlayerOpen]);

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

  // One tab per part this narration actually has, in playing order.
  const sectionPills = sections.map((sec, idx) => ({ idx, label: SECTION_LABELS[sec.section] ?? sec.section }));

  // Colors come from the reader's tokens (app/reader.css), which switch with
  // the `.dark` class on <html> like the rest of the reading site.

  // Slide bottom-up on mobile, right-to-left on desktop, with fade-in
  const animClasses = isVisible
    ? 'translate-y-0 lg:translate-x-0 opacity-100'
    : 'translate-y-full lg:translate-y-0 lg:translate-x-full opacity-0';

  return (
    <div
      className={`fixed inset-0 lg:left-auto lg:right-0 lg:w-96 xl:w-[28rem] lg:h-screen lg:border-l z-50 flex flex-col select-none transition-transform duration-300 ease-out shadow-[0_0_40px_rgba(0,0,0,0.15)] bg-r-bg text-r-ink border-r-line font-r-sans ${animClasses}`}
    >
      {/* Top Header — gear (settings) left, close right */}
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-r-line bg-r-raised">
        <button
          onClick={() => setShowSettings((s) => !s)}
          className={`w-11 h-11 -ml-2 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
            showSettings
              ? 'bg-r-seg text-r-ink'
              : 'text-r-ink-2 hover:text-r-ink hover:bg-r-wash'
          }`}
          aria-label="Read-along settings"
          aria-expanded={showSettings}
        >
          <Settings2 size={19} />
        </button>

        <div className="text-center min-w-0">
          <h2 className="text-[15px] font-semibold">
            Read along
          </h2>
          <p className="text-[13px] text-r-ink-2">
            Voice: {voiceName}
          </p>
        </div>

        <button
          onClick={toggleFullPlayer}
          className="w-11 h-11 -mr-2 flex items-center justify-center hover:bg-r-wash rounded-lg text-r-ink-2 hover:text-r-ink transition-colors cursor-pointer"
          aria-label="Close player"
        >
          <X size={20} />
        </button>
      </header>

      {/* Settings panel — slides down under the header; backdrop closes it */}
      <SettingsPanel
        open={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        updateSettings={updateSettings}
      />

      {/* Playback error banner — surfaces the real iOS failure reason on-screen
          (MediaError code or play() rejection) since phones have no console. */}
      {errorMessage && (
        <div role="alert" className="flex items-start gap-2 border-b border-r-line bg-r-wash px-4 py-2.5">
          <p className="flex-1 text-[14px] text-r-ink">The narration couldn’t play on this device. Check your connection and try again.</p>
          <button
            onClick={clearError}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-seg"
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Section navigation tabs — right-edge fade hints at horizontal overflow */}
      <div className="relative border-b border-r-line">
        <div ref={pillsRef} className="py-3.5 px-4 overflow-x-auto scrollbar-none flex justify-start gap-2">
          {sectionPills.map(pill => {
            const isActive = pill.idx === currentSectionIndex;
            const isPast = pill.idx < currentSectionIndex;
            return (
              <button
                key={pill.idx}
                onClick={() => setSection(pill.idx)}
                aria-current={isActive ? 'true' : undefined}
                className={`relative px-3 py-2 rounded-lg text-[14px] font-medium whitespace-nowrap transition-all border border-solid cursor-pointer overflow-hidden ${
                  isActive
                    ? 'bg-r-gold text-r-on-gold border-transparent'
                    : isPast
                    ? 'bg-transparent text-r-ink-2 border-r-line hover:text-r-ink'
                    : 'bg-r-raised text-r-ink border-r-line hover:border-r-line-2'
                }`}
              >
                {pill.label}
                {/* How far through this part the voice is. */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-r-on-gold/30"
                    style={{ transform: `scaleX(${Math.min(1, livePct / 100)})` }}
                  />
                )}
              </button>
            );
          })}
        </div>
        {/* Fade gradient signalling more pills to the right */}
        <div className="pointer-events-none absolute top-0 right-0 h-full w-8 bg-gradient-to-l from-r-bg to-transparent" />
      </div>

      {/* Center: Lyrics Sentence Scroller */}
      <div className={`flex min-h-0 flex-1 flex-col ${fontTheme === 'serif' ? 'font-r-serif' : 'font-r-sans'}`}>
        <SentenceScroller
          sentences={currentSection?.sentences || []}
          currentSentenceIndex={currentSentenceIndex}
          currentTime={currentTime}
          onSentenceClick={(time) => seek(time)}
          textSize={textSize}
        />
      </div>

      {/* Bottom Controls Panel — safe-area padding keeps controls clear of the
          iOS home indicator in PWA standalone mode. */}
      <footer
        className="border-t px-6 pt-6 sm:px-8 sm:pt-8 space-y-5 flex-shrink-0 border-r-line bg-r-raised"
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
            <div className="relative h-1.5 w-full rounded-lg bg-r-line">
              <div
                className={`absolute left-0 top-0 h-full bg-r-gold rounded-lg ${isScrubbing ? '' : ''}`}
                style={{ width: `${progressPct}%` }}
              />
              {/* Grab dot — always visible (touch has no hover), grows while
                  hovering or actively scrubbing. */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-lg shadow border-2 transition-transform bg-r-ink border-r-bg ${isScrubbing ? 'scale-125' : 'scale-100 group-hover:scale-110'}`}
                style={{ left: `calc(${progressPct}% - 7px)` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between tnum text-[13px] text-r-ink-2">
            <span>{formatTime(isScrubbing ? scrubRatio * sectionDuration : currentTime)}</span>
            <SpeedControl className="-my-2 text-r-ink-2 hover:text-r-ink" />
            <span>{formatTime(sectionDuration)}</span>
          </div>
        </div>

        {/* Transport: previous / next part on the outside, 15-second steps next to play. */}
        <div className="flex items-center justify-between max-w-xs mx-auto pt-1">
          <button
            onClick={prevSection}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg transition-colors cursor-pointer text-r-ink-2 hover:text-r-ink hover:bg-r-wash"
            aria-label={currentSectionIndex === 0 ? 'Back to the start' : 'Previous part'}
          >
            <SkipBack size={21} />
          </button>
          <button
            onClick={skipBackward}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg transition-colors cursor-pointer text-r-ink-2 hover:text-r-ink hover:bg-r-wash"
            aria-label="Rewind 15 seconds"
          >
            <RotateCcw size={21} />
          </button>

          <button
            onClick={isPlaying ? pause : play}
            className="w-16 h-16 shrink-0 rounded-lg bg-r-gold text-r-on-gold flex items-center justify-center transition-all cursor-pointer shadow-sm border-none"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-1" />}
          </button>

          <button
            onClick={skipForward}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg transition-colors cursor-pointer text-r-ink-2 hover:text-r-ink hover:bg-r-wash"
            aria-label="Forward 15 seconds"
          >
            <RotateCw size={21} />
          </button>
          <button
            onClick={nextSection}
            disabled={currentSectionIndex >= sections.length - 1}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg transition-colors cursor-pointer text-r-ink-2 hover:text-r-ink hover:bg-r-wash disabled:opacity-30 disabled:cursor-default disabled:hover:bg-transparent"
            aria-label="Next part"
          >
            <SkipForward size={21} />
          </button>
        </div>
      </footer>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Settings panel — read-along customization
// ───────────────────────────────────────────────────────────────────────────

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  settings: AudioSettings;
  updateSettings: (patch: Partial<AudioSettings>) => void;
}

function SettingsPanel({ open, onClose, settings, updateSettings }: SettingsPanelProps) {
  if (!open) return null;

  return (
    <>
      {/* Click-away backdrop */}
      <div
        className="absolute inset-0 top-16 z-10 cursor-default"
        onClick={onClose}
        aria-hidden
      />
      <div className="absolute left-0 right-0 top-16 z-20 border-b border-r-line bg-r-raised shadow-xl px-5 py-4 space-y-4 animate-fade-in-up">
        <p className="text-[14px] font-semibold text-r-ink">
          Read-along
        </p>

        <ToggleRow
          label="Auto-scroll"
          hint="Follow the narration automatically"
          value={settings.autoScroll}
          onChange={(v) => updateSettings({ autoScroll: v })}
        />

        <ToggleRow
          label="Line highlight"
          hint="Emphasise the current line"
          value={settings.lineHighlight}
          onChange={(v) => updateSettings({ lineHighlight: v })}
        />

        <SegmentRow
          label="Word highlight"
          value={settings.wordHighlight}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'color', label: 'Color' },
            { value: 'background', label: 'Fill' },
            { value: 'both', label: 'Both' },
          ]}
          onChange={(v) => updateSettings({ wordHighlight: v as WordHighlightStyle })}
        />

        {/* View mode is mobile-only — the desktop sidebar is too narrow for the
            flowing paragraph layout, so hide the control there. */}
        <div className="lg:hidden">
          <SegmentRow
            label="View"
            value={settings.viewMode}
            options={[
              { value: 'scroller', label: 'Scroller' },
              { value: 'paragraph', label: 'Paragraph' },
            ]}
            onChange={(v) => updateSettings({ viewMode: v as AudioSettings['viewMode'] })}
          />
        </div>
      </div>
    </>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-r-ink">{label}</p>
        {hint && (
          <p className="text-[13px] text-r-ink-2">{hint}</p>
        )}
      </div>
      <button
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className={`relative w-11 h-6 shrink-0 rounded-full transition-colors cursor-pointer ${
          value ? 'bg-r-gold' : 'bg-r-line'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            value ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function SegmentRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[15px] font-medium text-r-ink">{label}</p>
      <div className="flex gap-1 p-0.5 rounded-lg bg-r-bg border border-r-line">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              onClick={() => onChange(opt.value)}
              className={`flex-1 px-2 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-r-gold text-r-on-gold'
                  : 'text-r-ink-2 hover:text-r-ink'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
