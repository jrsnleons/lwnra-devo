"use client";

import React, { useEffect, useRef } from 'react';
import SheetHandle from './SheetHandle';

/**
 * A panel that drops under its trigger on wide screens and rises as a bottom
 * sheet on phones. Escape or a click outside closes it, and focus returns to
 * the trigger. The parent positions it (relative wrapper) and owns `open`.
 */
export default function Popover({
  open,
  onClose,
  label,
  align = 'right',
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  align?: 'left' | 'right';
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    // Focus the panel itself so the first control isn't pre-selected.
    panel.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || trigger?.contains(t)) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      trigger?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="r-fade fixed inset-0 z-40 bg-black/30 md:hidden" aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        tabIndex={-1}
        aria-label={label}
        className={`r-sheet fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-r-line bg-r-raised px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5 text-r-ink shadow-[0_-8px_30px_rgba(0,0,0,0.12)] focus:outline-none md:absolute md:inset-x-auto md:bottom-auto md:top-full md:mt-2 md:w-[320px] md:rounded-xl md:border md:pb-5 md:shadow-[0_10px_40px_rgba(0,0,0,0.12)] ${
          align === 'right' ? 'md:right-0' : 'md:left-0'
        }`}
      >
        <SheetHandle targetRef={panel} onDismiss={onClose} className="-mt-3 mb-1" />
        {children}
      </div>
    </>
  );
}
