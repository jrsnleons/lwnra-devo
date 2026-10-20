"use client";

import React, { useEffect, useState } from 'react';
import { Copy, Highlighter } from 'lucide-react';
import { useNotice } from './Notice';

/**
 * Appears beside selected devotional text with Highlight and Copy. It sits
 * below the selection on touch screens, where the system's own menu takes the
 * space above.
 */
export default function SelectionMenu({ onHighlight, title }: { onHighlight: (text: string) => void; title: string }) {
  const notify = useNotice();
  const [sel, setSel] = useState<{ text: string; top: number; left: number } | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const coarse = window.matchMedia('(pointer: coarse)').matches;

    const capture = () => {
      const s = window.getSelection();
      const text = s?.toString().trim() ?? '';
      if (!s || s.isCollapsed || text.length < 3 || text.length > 600) return setSel(null);
      const anchor = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      if (!anchor?.closest('[data-highlightable]')) return setSel(null);
      const rect = s.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      const left = Math.min(Math.max(rect.left + rect.width / 2, 110), window.innerWidth - 110);
      const above = rect.top - 56;
      const top = coarse || above < 12 ? rect.bottom + 14 : above;
      setSel({ text, top, left });
    };

    const onChange = () => {
      if (timer) clearTimeout(timer);
      const s = window.getSelection();
      if (!s || s.isCollapsed) {
        setSel(null);
        return;
      }
      // Wait for the selection to settle so the menu doesn't chase a drag.
      timer = setTimeout(capture, 300);
    };
    const onScroll = () => setSel(null);

    document.addEventListener('selectionchange', onChange);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!sel) return null;

  const clear = () => {
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };

  const btn = 'flex h-11 items-center gap-2 px-3.5 text-[14px] font-medium hover:bg-white/10';

  return (
    <div
      role="toolbar"
      aria-label="Selected text"
      style={{ top: sel.top, left: sel.left }}
      className="fixed z-40 flex -translate-x-1/2 overflow-hidden rounded-lg bg-r-ink text-r-bg shadow-[0_6px_24px_rgba(0,0,0,0.2)]"
      onMouseDown={e => e.preventDefault()}
    >
      <button
        type="button"
        className={btn}
        onClick={() => {
          onHighlight(sel.text);
          clear();
        }}
      >
        <Highlighter size={16} aria-hidden="true" /> Highlight
      </button>
      <span className="w-px bg-white/15" aria-hidden="true" />
      <button
        type="button"
        className={btn}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(`“${sel.text}”\n— ${title}, LWNRA Devotionals`);
            notify('Copied with the devotional’s title.');
          } catch {
            notify('Could not copy. Use your device’s copy instead.');
          }
          clear();
        }}
      >
        <Copy size={16} aria-hidden="true" /> Copy
      </button>
    </div>
  );
}
