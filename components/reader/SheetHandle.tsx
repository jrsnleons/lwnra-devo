"use client";

import React, { useRef } from 'react';

const DISMISS_DISTANCE = 0.25; // fraction of the sheet's height
const DISMISS_VELOCITY = 0.6; // px per ms
const RUBBER = 0.12; // how far an upward drag follows the finger

/**
 * The grab bar at the top of a phone bottom sheet. Drag it down to dismiss: the
 * sheet follows the finger, then either flies off (past a quarter of its height,
 * or flicked) or springs back. Dragging up pulls against a little resistance.
 * Mouse, touch and pen all work; the bar is also a button, so Enter or Space
 * closes the sheet. Hidden from 768px, where sheets become anchored panels.
 */
export default function SheetHandle({
  targetRef,
  onDismiss,
  className = '',
}: {
  /** The sheet element to move. */
  targetRef: React.RefObject<HTMLElement | null>;
  /** Called once the sheet has left the screen. */
  onDismiss: () => void;
  className?: string;
}) {
  const drag = useRef<{ id: number; startY: number; lastY: number; lastT: number; v: number; dy: number } | null>(null);

  const moved = useRef(false);

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // `translate` rather than `transform`, so the entrance animation (which owns
  // `transform`) and the drag never fight over the same property.
  const move = (dy: number, animate: boolean) => {
    const el = targetRef.current;
    if (!el) return;
    el.style.transition = animate && !reduced() ? 'translate 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    el.style.translate = dy ? `0 ${dy}px` : '';
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = false;
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0, dy: 0 };
    move(0, false);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = e.clientY - d.startY;
    if (Math.abs(raw) > 4) moved.current = true;
    d.dy = raw < 0 ? raw * RUBBER : raw;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    move(d.dy, false);
  };

  const finish = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const el = targetRef.current;
    const height = el?.getBoundingClientRect().height ?? 0;
    const dismiss = !cancelled && height > 0 && (d.dy > height * DISMISS_DISTANCE || (d.v > DISMISS_VELOCITY && d.dy > 24));
    if (!dismiss) {
      move(0, true);
      return;
    }
    if (reduced()) {
      onDismiss();
      move(0, false);
      return;
    }
    move(height, true);
    window.setTimeout(() => {
      onDismiss();
      move(0, false);
    }, 220);
  };

  return (
    <button
      type="button"
      aria-label="Close. Drag down to dismiss."
      onClick={e => {
        // A tap or key press closes; the click that ends a drag does not.
        if (!moved.current) onDismiss();
        moved.current = false;
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={e => finish(e, false)}
      onPointerCancel={e => finish(e, true)}
      style={{ touchAction: 'none' }}
      className={`flex h-9 w-full cursor-grab items-center justify-center active:cursor-grabbing md:hidden ${className}`}
    >
      <span className="h-1 w-10 rounded-full bg-r-rule-2" aria-hidden="true" />
    </button>
  );
}
