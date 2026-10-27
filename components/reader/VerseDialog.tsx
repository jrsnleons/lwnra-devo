"use client";

import SheetHandle from './SheetHandle';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Bookmark, Loader2, Search, X } from 'lucide-react';
import { DEFAULT_SIZE_INDEX, KEYS, TEXT_SIZES, readString, useSavedVerses } from './storage';
import { useNotice } from './Notice';
import { DEFAULT_TRANSLATIONS } from '@/lib/translations';

export type Translation = string;

type Open = (reference?: string, context?: string) => void;
const LookupContext = createContext<Open>(() => {});

/** Opens the passage dialog: with a reference to show it, or empty to search. */
export function useVerseLookup() {
  return useContext(LookupContext);
}

interface Result {
  reference: string;
  verses: { verse: number; text: string }[];
}

export function VerseLookupProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  // The admin chooses these; the defaults hold until the list arrives.
  const [choices, setChoices] = useState<string[]>(DEFAULT_TRANSLATIONS);
  const choicesRef = useRef<string[]>(DEFAULT_TRANSLATIONS);
  const [translation, setTranslation] = useState<Translation>(DEFAULT_TRANSLATIONS[0]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState('');
  // Follow the reader's text size, so large print carries into the dialog.
  const [size, setSize] = useState<number>(TEXT_SIZES[DEFAULT_SIZE_INDEX]);
  const [saved, setSaved] = useSavedVerses();
  const notify = useNotice();
  const request = useRef(0);

  const lookUp = useCallback(async (reference: string, t: Translation) => {
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/bible?reference=${encodeURIComponent(reference)}&translation=${t}`);
      const data = await res.json().catch(() => ({}));
      if (id !== request.current) return;
      if (!res.ok || !Array.isArray(data.verses) || data.verses.length === 0) {
        setResult(null);
        setError(res.status === 400 ? `“${reference}” isn’t a passage we recognise. Try a form like John 3:16 or Psalm 23.` : 'The passage could not be loaded. Check your connection and try again.');
      } else {
        setResult({ reference: data.reference || reference, verses: data.verses });
      }
    } catch {
      if (id === request.current) setError('The passage could not be loaded. Check your connection and try again.');
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  const open: Open = useCallback(
    (reference, ctx = '') => {
      const saved = readString('lwnra_preferred_translation');
      const t = saved && choicesRef.current.includes(saved) ? saved : choicesRef.current[0];
      setTranslation(t);
      setContext(ctx);
      setSize(TEXT_SIZES[Number(readString(KEYS.size))] ?? TEXT_SIZES[DEFAULT_SIZE_INDEX]);
      setResult(null);
      setError('');
      setQuery(reference || '');
      dialog.current?.showModal();
      if (reference) lookUp(reference, t);
    },
    [lookUp]
  );

  useEffect(() => {
    fetch('/api/translations')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (Array.isArray(data?.translations) && data.translations.length > 0) {
          choicesRef.current = data.translations;
          setChoices(data.translations);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    // Clicking the backdrop (the dialog element itself, outside its content) closes it.
    const onClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener('click', onClick);
    return () => d.removeEventListener('click', onClick);
  }, []);

  const isSaved = !!result && saved.some(v => v.reference.toLowerCase() === result.reference.toLowerCase());
  const toggleSave = () => {
    if (!result) return;
    if (isSaved) {
      setSaved(prev => prev.filter(v => v.reference.toLowerCase() !== result.reference.toLowerCase()));
      notify(`Removed ${result.reference} from your saved verses.`);
    } else {
      const text = result.verses.map(v => v.text).join(' ').slice(0, 400);
      setSaved(prev => [...prev, { reference: result.reference, text, devotionalTitle: context, savedAt: new Date().toISOString() }]);
      notify(`Saved ${result.reference}.`);
    }
  };

  return (
    <LookupContext.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="lookup-title"
        className="m-auto mb-0 w-full max-w-none rounded-t-2xl border border-r-line bg-r-raised p-0 text-r-ink backdrop:bg-black/40 md:mb-auto md:max-w-[560px] md:rounded-xl"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <SheetHandle targetRef={dialog} onDismiss={() => dialog.current?.close()} className="-mb-1 mt-1" />
          <div className="flex items-center justify-between gap-3 border-b border-r-line px-5 py-3">
            <h2 id="lookup-title" className="font-r-serif text-[18px] font-medium">
              {result?.reference || 'Look up a passage'}
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink">
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
            <form
              role="search"
              onSubmit={e => {
                e.preventDefault();
                if (query.trim()) lookUp(query.trim(), translation);
              }}
              className="flex gap-2"
            >
              <label htmlFor="lookup-q" className="sr-only">Passage</label>
              <input
                id="lookup-q"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="e.g. Psalm 23 or John 3:16-18"
                autoComplete="off"
                className="h-11 min-w-0 flex-1 rounded-lg border border-r-line-2 bg-r-bg px-3 text-[16px] text-r-ink placeholder:text-r-ink-2 focus:border-r-gold focus:outline-none"
              />
              <button type="submit" aria-label="Look up" className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-r-ink text-r-bg">
                <Search size={18} aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="group" aria-label="Translation" className="flex gap-0.5">
                {choices.map(t => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={t === translation}
                    onClick={() => {
                      setTranslation(t);
                      if (result || query.trim()) lookUp(result?.reference || query.trim(), t);
                    }}
                    className={`h-9 rounded-md px-2.5 text-[13px] font-medium tracking-[0.04em] ${t === translation ? 'bg-r-seg text-r-ink' : 'text-r-ink-2 hover:text-r-ink'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {result && (
                <button type="button" onClick={toggleSave} aria-pressed={isSaved} className="flex h-9 items-center gap-2 rounded-md px-2.5 text-[14px] font-medium text-r-ink hover:bg-r-wash">
                  <Bookmark size={16} aria-hidden="true" fill={isSaved ? 'currentColor' : 'none'} />
                  {isSaved ? 'Saved' : 'Save verse'}
                </button>
              )}
            </div>

            <div aria-live="polite" className="min-h-[120px]">
              {loading ? (
                <p className="flex items-center gap-2 text-r-ink-2"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading the passage…</p>
              ) : error ? (
                <p className="text-r-ink-2">{error}</p>
              ) : result ? (
                <div className="r-read" style={{ ['--r-size' as string]: `${Math.max(18, size)}px` }}>
                  {result.verses.map((v, i) => (
                    <p key={i} className={v.verse ? 'r-hang r-verse md:!pl-[26px]' : ''}>
                      {v.verse > 0 && <span className="r-num md:!left-0 md:!w-[18px]">{v.verse}</span>}
                      {v.text}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-r-ink-2">Type a book and chapter, with verses if you like.</p>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </LookupContext.Provider>
  );
}
