"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Pause, Play, Plus, Search } from 'lucide-react';
import { Panel, SectionTitle, btn, field, hint } from '../ui';

// Browse ElevenLabs voices, listen to each one's sample, and add the ones you
// like to the narration pool. Listing and previews cost no credits.

interface Voice {
  voiceId: string;
  ownerId: string | null;
  name: string;
  gender: string | null;
  age: string | null;
  accent: string | null;
  description: string | null;
  useCase: string | null;
  previewUrl: string | null;
  inPool: boolean;
}

type Source = 'library' | 'account';

const GENDERS = [['', 'Any gender'], ['female', 'Female'], ['male', 'Male']];
const AGES = [['', 'Any age'], ['young', 'Young'], ['middle_aged', 'Middle aged'], ['old', 'Older']];
const ACCENTS = [
  ['', 'Any accent'], ['american', 'American'], ['british', 'British'], ['australian', 'Australian'],
  ['canadian', 'Canadian'], ['irish', 'Irish'], ['filipino', 'Filipino'], ['indian', 'Indian'], ['african', 'African'],
];
const USES = [['narrative_story', 'Good for narration'], ['informative_educational', 'Good for teaching'], ['conversational', 'Conversational'], ['', 'Any use']];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function VoiceBrowser({ onToast, onAdded }: { onToast: (msg: string, type: 'success' | 'error' | 'info') => void; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<Source>('library');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [accent, setAccent] = useState('');
  const [useCase, setUseCase] = useState('narrative_story');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const request = useRef(0);

  const load = useCallback(
    async (page?: string) => {
      const id = ++request.current;
      setLoading(true);
      setError('');
      const q = new URLSearchParams({ source });
      if (query) q.set('search', query);
      if (source === 'library') {
        if (gender) q.set('gender', gender);
        if (age) q.set('age', age);
        if (accent) q.set('accent', accent);
        if (useCase) q.set('useCase', useCase);
      }
      if (page) q.set('page', page);
      try {
        const res = await fetch(`/api/admin/audio/library?${q}`);
        const data = await res.json();
        if (id !== request.current) return;
        if (!res.ok) throw new Error(data.error);
        setVoices(prev => (page ? [...prev, ...data.voices] : data.voices));
        setNext(data.next);
      } catch (err) {
        if (id !== request.current) return;
        setError(err instanceof Error && err.message ? err.message : 'Could not load voices.');
        if (!page) setVoices([]);
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [source, query, gender, age, accent, useCase]
  );

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  useEffect(() => () => audio.current?.pause(), []);

  const togglePreview = (v: Voice) => {
    if (!v.previewUrl) return;
    if (playing === v.voiceId) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    const a = new Audio(v.previewUrl);
    a.onended = () => setPlaying(null);
    a.onerror = () => {
      setPlaying(null);
      onToast(`The sample for ${v.name} could not be played.`, 'error');
    };
    a.play().catch(() => setPlaying(null));
    audio.current = a;
    setPlaying(v.voiceId);
  };

  const add = async (v: Voice) => {
    setAdding(v.voiceId);
    try {
      const res = await fetch('/api/admin/audio/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceId: v.voiceId, ownerId: v.ownerId, name: v.name, gender: v.gender, style: v.description }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setVoices(prev => prev.map(x => (x.voiceId === v.voiceId ? { ...x, inPool: true } : x)));
      onToast(`${v.name} is now in the voice pool.`, 'success');
      onAdded();
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : `Could not add ${v.name}.`, 'error');
    } finally {
      setAdding(null);
    }
  };

  const select = (id: string, value: string, set: (v: string) => void, options: string[][], label: string) => (
    <div className="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-2">{label}</label>
      <select id={id} value={value} onChange={e => set(e.target.value)} className={`${field} h-9 py-0`}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );

  return (
    <section aria-labelledby="browse-h" className="flex flex-col gap-3">
      <SectionTitle
        id="browse-h"
        aside={
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className={btn(open ? 'ghost' : 'default', 'sm')}>
            {open ? 'Close' : <><Search size={13} aria-hidden="true" /> Find voices</>}
          </button>
        }
      >
        Find new voices
      </SectionTitle>
      {!open && <p className={hint}>Listen to voices from the ElevenLabs Voice Library and add the ones you like to the pool.</p>}

      {open && (
        <Panel className="flex flex-col gap-4 p-5">
          <div role="group" aria-label="Where to look" className="flex w-fit gap-1 rounded-md bg-neutral-wash p-1">
            {([['library', 'Voice Library'], ['account', 'Your ElevenLabs voices']] as const).map(([s, l]) => (
              <button
                key={s}
                type="button"
                aria-pressed={source === s}
                onClick={() => setSource(s)}
                className={`h-8 rounded px-3 text-[13px] font-medium ${source === s ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-ink-2 hover:text-ink'}`}
              >
                {l}
              </button>
            ))}
          </div>

          <form
            role="search"
            onSubmit={e => {
              e.preventDefault();
              setQuery(search.trim());
            }}
            className="flex gap-2"
          >
            <label htmlFor="voice-search" className="sr-only">Search voices</label>
            <input
              id="voice-search"
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={source === 'library' ? 'Search by name or feel, like "warm" or "calm narrator"' : 'Search your voices'}
              className={`${field} h-9 py-0`}
            />
            <button type="submit" className={btn('default')}>Search</button>
          </form>

          {source === 'library' && (
            <div className="flex flex-wrap gap-3">
              {select('vb-use', useCase, setUseCase, USES, 'Use')}
              {select('vb-gender', gender, setGender, GENDERS, 'Gender')}
              {select('vb-age', age, setAge, AGES, 'Age')}
              {select('vb-accent', accent, setAccent, ACCENTS, 'Accent')}
            </div>
          )}

          {error && <p role="alert" className="rounded-md bg-bad-wash px-3 py-2.5 text-[13px] text-bad">{error}</p>}

          {!error && !loading && voices.length === 0 && (
            <p className={hint}>No voices match. Try fewer filters or a different word.</p>
          )}

          {voices.length > 0 && (
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {voices.map(v => {
                const details = [v.gender, v.age, v.accent].filter(Boolean).map(s => cap(s!)).join(' · ');
                return (
                  <li key={v.voiceId} className="flex flex-col gap-3 rounded-md border border-rule bg-white p-3.5">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => togglePreview(v)}
                        disabled={!v.previewUrl}
                        aria-label={`${playing === v.voiceId ? 'Stop' : 'Play'} the sample of ${v.name}`}
                        className="grid h-10 w-10 flex-none place-items-center rounded-full border border-rule-2 text-ink hover:bg-paper disabled:opacity-40"
                      >
                        {playing === v.voiceId ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                      </button>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-[14px] font-semibold text-ink">{v.name}</span>
                        {details && <span className="text-[13px] text-ink-2">{details}</span>}
                      </div>
                    </div>
                    {v.description && <p className="line-clamp-2 text-[13px] text-ink-2">{cap(v.description)}</p>}
                    <div className="mt-auto">
                      {v.inPool ? (
                        <span className="inline-flex h-8 items-center gap-1.5 text-[13px] font-medium text-ok">
                          <Check size={14} aria-hidden="true" /> In the pool
                        </span>
                      ) : (
                        <button type="button" onClick={() => add(v)} disabled={adding !== null} className={btn('default', 'sm')}>
                          {adding === v.voiceId ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                          Add to pool
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {loading && (
            <p className={`${hint} flex items-center gap-2`}><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading voices…</p>
          )}
          {!loading && next && (
            <button type="button" onClick={() => load(next)} className={btn('default', 'md', 'self-center')}>Show more voices</button>
          )}
          {source === 'library' && (
            <p className={hint}>Adding a Library voice also saves it to your ElevenLabs account, which uses one of its voice slots.</p>
          )}
        </Panel>
      )}
    </section>
  );
}
