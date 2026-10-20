"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { SPEED_OPTIONS, useAudioPlayer } from './AudioPlayerProvider';

const label = (rate: number) => `${rate}×`;

/**
 * Playback speed picker: a button showing the current rate that opens a small
 * menu of 0.75× to 2×. Arrow keys move, Enter/Space picks, Escape closes.
 */
export default function SpeedControl({ className = '' }: { className?: string }) {
  const { playbackRate, setSpeed } = useAudioPlayer();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusItem = (i: number) => {
    const n = SPEED_OPTIONS.length;
    itemRefs.current[(i + n) % n]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const current = Math.max(0, SPEED_OPTIONS.indexOf(playbackRate));
    focusItem(current);
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
    // Only run when the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const i = itemRefs.current.findIndex(el => el === document.activeElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      focusItem(i + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      focusItem(i - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusItem(SPEED_OPTIONS.length - 1);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Playback speed, ${playbackRate} times`}
        className={`tnum flex h-11 min-w-11 items-center justify-center rounded-lg px-1.5 text-[14px] font-medium hover:bg-r-wash ${className}`}
      >
        {label(playbackRate)}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Playback speed"
          onKeyDown={onMenuKey}
          className="absolute bottom-full left-1/2 z-40 mb-2 w-32 -translate-x-1/2 rounded-xl border border-r-rule bg-r-raised p-1 shadow-[0_8px_28px_rgba(0,0,0,0.14)]"
        >
          {SPEED_OPTIONS.map((rate, i) => {
            const selected = rate === playbackRate;
            return (
              <button
                key={rate}
                ref={el => { itemRefs.current[i] = el; }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => {
                  setSpeed(rate);
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                className="tnum flex h-10 w-full items-center justify-between rounded-lg px-3 text-[15px] text-r-ink hover:bg-r-wash focus-visible:bg-r-wash"
              >
                <span>{label(rate)}{rate === 1 ? <span className="ml-1.5 text-[13px] text-r-ink-2">Normal</span> : null}</span>
                {selected && <Check size={16} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
