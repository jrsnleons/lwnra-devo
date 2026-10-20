"use client";

import React, { useEffect, useState } from 'react';
import { Bookmark, Search, Share } from 'lucide-react';
import { ListenButton } from './Listening';
import { iconButton } from './ReaderShell';

export interface RailSection {
  id: string;
  label: string;
}

/** "On this page": jumps to a part of the devotional and marks the one in view. */
export function SectionRail({ sections }: { sections: RailSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections.map(s => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    if (els.length === 0) return;
    // A heading counts as "current" once it crosses the upper third of the viewport.
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-96px 0px -66% 0px' }
    );
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  const jump = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    setActive(id);
    el?.focus({ preventScroll: true });
  };

  return (
    <nav aria-label="In this devotional" className="flex flex-col gap-3">
      <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-r-ink-2">In this devotional</p>
      <ul className="m-0 flex list-none flex-col gap-0.5 border-l border-r-rule p-0">
        {sections.map(s => {
          const on = s.id === active;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                onClick={e => jump(e, s.id)}
                aria-current={on ? 'location' : undefined}
                className={`-ml-px flex min-h-10 items-center border-l-2 py-1.5 pl-4 pr-2 text-[15px] no-underline ${on ? 'border-r-gold font-medium text-r-ink' : 'border-transparent text-r-ink-2 hover:text-r-ink'}`}
              >
                {s.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Listen, save, share and look up, kept in reach beside the text. While the
 * narration is playing, its player takes the Listen button's place so the page
 * never shows two play buttons.
 */
export function ActionRail({
  hasAudio,
  player,
  isSaved,
  onSave,
  onShare,
  onLookup,
}: {
  hasAudio: boolean;
  /** The docked player; shown instead of the Listen button when set. */
  player: React.ReactNode;
  isSaved: boolean;
  onSave: () => void;
  onShare: () => void;
  onLookup: () => void;
}) {
  const row = `${iconButton} w-full justify-start gap-3 px-3 text-[15px]`;
  return (
    <div className="flex flex-col gap-3">
      {player ?? (hasAudio && <ListenButton className={`${row} font-medium text-r-gold-ink`} />)}
      <div className="flex flex-col gap-0.5">
        <button type="button" className={row} onClick={onSave} aria-pressed={isSaved}>
          <Bookmark size={18} aria-hidden="true" fill={isSaved ? 'currentColor' : 'none'} /> {isSaved ? 'Saved' : 'Save for later'}
        </button>
        <button type="button" className={row} onClick={onShare}>
          <Share size={18} aria-hidden="true" /> Share
        </button>
        <button type="button" className={row} onClick={onLookup}>
          <Search size={18} aria-hidden="true" /> Look up a passage
        </button>
      </div>
    </div>
  );
}
