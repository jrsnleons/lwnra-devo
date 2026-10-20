"use client";

import { useEffect } from 'react';

const NAME = 'r-now-sentence';

type HighlightRegistry = { set: (name: string, h: unknown) => void; delete: (name: string) => void };
type HighlightCtor = new (...ranges: Range[]) => unknown;

function registry(): { reg: HighlightRegistry; Highlight: HighlightCtor } | null {
  const css = (globalThis as { CSS?: { highlights?: HighlightRegistry } }).CSS;
  const Highlight = (globalThis as { Highlight?: HighlightCtor }).Highlight;
  return css?.highlights && Highlight ? { reg: css.highlights, Highlight } : null;
}

/**
 * Finds `sentence` inside `el` while ignoring case, punctuation and spacing
 * (the narration script and the page differ in those), and returns a Range
 * over it in the page's own text.
 */
function findRange(el: HTMLElement, sentence: string): Range | null {
  const keep: { node: Text; offset: number }[] = [];
  let flat = '';
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    // Verse and question numbers aren't read aloud.
    acceptNode: n => ((n.parentElement?.closest('.r-num') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)),
  });
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const t = n.data.toLowerCase();
    for (let i = 0; i < t.length; i++) {
      if (/[a-z0-9]/.test(t[i])) {
        flat += t[i];
        keep.push({ node: n, offset: i });
      }
    }
  }
  const target = sentence.toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (target.length < 6) return null;
  const head = target.slice(0, Math.min(24, target.length));
  const start = flat.indexOf(head);
  if (start < 0) return null;
  // Prefer the sentence's own ending; if the script was reworded, fall back to its length.
  const tail = target.slice(-Math.min(16, target.length));
  const tailAt = flat.indexOf(tail, start + head.length - tail.length);
  const end = tailAt >= 0 && tailAt - start < target.length * 1.5 ? tailAt + tail.length : Math.min(flat.length, start + target.length);
  const a = keep[start];
  const b = keep[end - 1];
  if (!a || !b) return null;
  const range = document.createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset + 1);
  return range;
}

/**
 * Marks the sentence the narration is reading, inside the paragraph that holds
 * it, with the CSS Custom Highlight API: the page's markup never changes, so
 * selection, highlights and verse links keep working. Browsers without the API
 * keep the paragraph-level marker only.
 */
export function useSentenceHighlight(block: string | null, sentence: string | undefined) {
  useEffect(() => {
    const api = registry();
    if (!api) return;
    const el = block ? document.querySelector<HTMLElement>(`[data-block="${block}"]`) : null;
    const range = el && sentence ? findRange(el, sentence) : null;
    if (range) api.reg.set(NAME, new api.Highlight(range));
    else api.reg.delete(NAME);
  }, [block, sentence]);

  useEffect(() => () => registry()?.reg.delete(NAME), []);
}
