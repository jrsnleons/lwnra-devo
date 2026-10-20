"use client";

import React from 'react';
import { useTheme } from '@/components/ThemeProvider';
import { TEXT_SIZES, type Face } from './storage';

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[14px] font-medium text-r-ink">{label}</legend>
      <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-lg bg-r-seg p-1">
        {options.map(o => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`h-10 rounded-md text-[15px] transition-colors ${
              o.value === value ? 'bg-r-raised text-r-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-r-ink-2 hover:text-r-ink'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function TextSettings({
  sizeIndex,
  setSizeIndex,
  face,
  setFace,
}: {
  sizeIndex: number;
  setSizeIndex: (i: number) => void;
  face: Face;
  setFace: (f: Face) => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const last = TEXT_SIZES.length - 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span id="size-label" className="text-[14px] font-medium text-r-ink">Text size</span>
        <div className="flex items-center gap-3" role="group" aria-labelledby="size-label">
          <button
            type="button"
            onClick={() => setSizeIndex(Math.max(0, sizeIndex - 1))}
            disabled={sizeIndex === 0}
            aria-label="Smaller text"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-r-rule-2 font-r-serif text-[15px] disabled:opacity-40"
          >
            A
          </button>
          <div className="flex flex-1 items-center justify-between px-1" aria-hidden="true">
            {TEXT_SIZES.map((_, i) => (
              <span key={i} className={`h-2 w-2 rounded-full ${i <= sizeIndex ? 'bg-r-gold' : 'bg-r-rule-2'}`} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSizeIndex(Math.min(last, sizeIndex + 1))}
            disabled={sizeIndex === last}
            aria-label="Larger text"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-r-rule-2 font-r-serif text-[21px] disabled:opacity-40"
          >
            A
          </button>
        </div>
        <span className="sr-only" aria-live="polite">Size {sizeIndex + 1} of {TEXT_SIZES.length}</span>
      </div>

      <Segmented<Face>
        label="Typeface"
        value={face}
        onChange={setFace}
        options={[
          { value: 'serif', label: <span className="font-r-serif">Literata</span> },
          { value: 'sans', label: <span className="font-r-sans">Hanken</span> },
        ]}
      />

      <Segmented<'light' | 'dark'>
        label="Page"
        value={theme}
        onChange={v => v !== theme && toggleTheme()}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />
    </div>
  );
}
