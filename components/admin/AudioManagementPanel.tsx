"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Pause, Play } from 'lucide-react';
import { formatDuration } from '@/lib/admin/status';
import { ConfirmDialog } from './editor/DevotionalEditor';
import { btn, field, hint } from './ui';
import { TTS_MODELS, modelName } from '@/lib/services/ttsModels';

// Narration for one devotional, sized for the editor's side rail: generate,
// listen to each part, fix a part's script, regenerate a single part.

interface AudioSection {
  section: string;
  scriptText: string;
  characters: number;
  isOverridden: boolean;
  status: string;
  audioDuration: number;
  audioUrl: string;
  errorMessage: string | null;
  isStale: boolean;
}

const SECTION_LABEL: Record<string, string> = {
  INTRO: 'Introduction',
  SCRIPTURE: 'Scripture',
  REFLECTION: 'Questions',
  EXPOSITION: 'Reflection',
  PRAYER: 'Prayer',
  OUTRO: 'Closing',
};

interface Props {
  devotionalId: string;
  title: string;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onStatusChange?: () => void;
}

export default function AudioManagementPanel({ devotionalId, onToast, onStatusChange }: Props) {
  const [sections, setSections] = useState<AudioSection[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [voiceId, setVoiceId] = useState('');
  const [voices, setVoices] = useState<{ voiceId: string; name: string }[]>([]);
  const [modelId, setModelId] = useState('');
  const [defaults, setDefaults] = useState<{ modelId: string; voiceName: string | null } | null>(null);
  const [madeWith, setMadeWith] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [savingScript, setSavingScript] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const [scriptRes, statusRes] = await Promise.all([
        fetch(`/api/admin/audio/script/${encodeURIComponent(devotionalId)}`),
        fetch(`/api/admin/audio/status/${encodeURIComponent(devotionalId)}`),
      ]);
      const scriptData = await scriptRes.json();
      const statusData = await statusRes.json();
      if (!scriptRes.ok || !statusRes.ok) {
        onToast(scriptData.error || statusData.error || 'Could not load the audio for this devotional.', 'error');
        return;
      }
      const byName = new Map<string, any>(statusData.sections.map((s: any) => [s.section, s]));
      setStatus(statusData.audioStatus);
      setVoiceId(v => v || statusData.voiceId || '');
      setMadeWith(statusData.sections.find((s: any) => s.status === 'READY' && s.modelId)?.modelId ?? null);
      setSections(scriptData.sections.map((s: any) => {
        const st = byName.get(s.section);
        return {
          section: s.section,
          scriptText: s.scriptText,
          characters: s.characters,
          isOverridden: s.isOverridden,
          status: st?.status || 'PENDING',
          audioDuration: st?.audioDuration || 0,
          audioUrl: st?.audioUrl || '',
          errorMessage: st?.errorMessage || null,
          isStale: !!st?.isStale,
        };
      }));
    } catch {
      onToast('Could not reach the server to load audio.', 'error');
    } finally {
      setLoading(false);
    }
  }, [devotionalId, onToast]);

  useEffect(() => {
    load();
    Promise.all([
      fetch('/api/admin/audio/voices?includeInactive=false').then(r => (r.ok ? r.json() : { voices: [] })),
      fetch('/api/admin/audio/settings').then(r => (r.ok ? r.json() : null)),
    ])
      .then(([v, s]) => {
        const list: { voiceId: string; name: string }[] = v.voices || [];
        setVoices(list);
        if (s) setDefaults({ modelId: s.modelId, voiceName: list.find(x => x.voiceId === s.voiceId)?.name ?? null });
      })
      .catch(() => {});
    return () => {
      audioRef.current?.pause();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load]);

  const poll = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    let attempts = 0;
    pollRef.current = setInterval(async () => {
      attempts++;
      try {
        const res = await fetch(`/api/admin/audio/status/${encodeURIComponent(devotionalId)}`);
        const data = await res.json();
        if (!res.ok) return;
        setStatus(data.audioStatus);
        if (data.audioStatus !== 'GENERATING' || attempts >= 40) {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          setGenerating(false);
          await load();
          onStatusChange?.();
          if (data.audioStatus === 'READY') onToast('Narration is ready.', 'success');
          else if (data.audioStatus === 'FAILED' || data.audioStatus === 'PARTIAL') onToast('Some parts did not finish. Try those parts again.', 'error');
        }
      } catch {
        // keep polling; a single dropped request is not a failure
      }
    }, 3000);
  };

  const generateAll = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/admin/audio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devotionalId, voiceId: voiceId || undefined, modelId: modelId || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus('GENERATING');
      onToast('Narration started. It usually takes a minute or two.', 'info');
      poll();
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : 'Narration could not start.', 'error');
      setGenerating(false);
    }
  };

  const regenerate = async (section: string) => {
    setGenerating(true);
    setSections(prev => prev.map(s => (s.section === section ? { ...s, status: 'GENERATING' } : s)));
    try {
      const res = await fetch('/api/admin/audio/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devotionalId, section, voiceId: voiceId || undefined, modelId: modelId || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast(`Generating the ${SECTION_LABEL[section]?.toLowerCase() ?? section} again.`, 'info');
      poll();
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : 'Could not start that part.', 'error');
      setGenerating(false);
      load();
    }
  };

  const saveScript = async (section: string, text: string) => {
    setSavingScript(true);
    try {
      const res = await fetch(`/api/admin/audio/script/${encodeURIComponent(devotionalId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ overrides: { [section]: text } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast(text ? 'Script saved. Generate that part again to hear it.' : 'Script reset to the devotional text.', 'success');
      setEditing(null);
      load();
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : 'Could not save the script.', 'error');
    } finally {
      setSavingScript(false);
    }
  };

  // Pull the verses fresh from the Bible, drop any hand-edited scripture script, then re-voice it.
  const refreshScripture = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`/api/admin/audio/script/${encodeURIComponent(devotionalId)}/refresh-scripture`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEditing(null);
      await regenerate('SCRIPTURE');
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : 'Could not refresh the scripture.', 'error');
      setGenerating(false);
    }
  };

  const deleteAll = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/audio/files?devotionalId=${encodeURIComponent(devotionalId)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      onToast('Deleted this devotional’s audio.', 'success');
      setConfirmDelete(false);
      await load();
      onStatusChange?.();
    } catch {
      onToast('Could not delete the audio files.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const togglePlay = (url: string) => {
    if (playing === url) {
      audioRef.current?.pause();
      setPlaying(null);
      return;
    }
    audioRef.current?.pause();
    const a = new Audio(url);
    a.addEventListener('ended', () => setPlaying(null));
    a.play().catch(() => {
      setPlaying(null);
      onToast('That file could not be played.', 'error');
    });
    audioRef.current = a;
    setPlaying(url);
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-[14px] text-ink-2">
        <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Loading audio…
      </p>
    );
  }

  const ready = sections.filter(s => s.status === 'READY');
  const total = ready.reduce((n, s) => n + s.audioDuration, 0);
  const hasAny = sections.some(s => s.audioUrl);
  const staleParts = sections.filter(s => s.isStale);

  const summary =
    status === 'GENERATING' || generating ? 'Generating narration…'
    : ready.length === sections.length && ready.length > 0 ? `${sections.length} parts · ${formatDuration(total)}${madeWith ? ` · ${modelName(madeWith)}` : ''}`
    : ready.length > 0 ? `${ready.length} of ${sections.length} parts ready`
    : 'No narration yet';

  return (
    <div className="flex flex-col gap-4">
      <p className="tnum text-[14px] text-ink" aria-live="polite">{summary}</p>

      {staleParts.length > 0 && (
        <p className="flex gap-2 rounded-md bg-attn-wash px-3 py-2.5 text-[13px] text-attn">
          <AlertTriangle size={15} className="mt-0.5 flex-none" aria-hidden="true" />
          {staleParts.length === sections.length
            ? 'The text changed after this narration was made. Generate it again so listeners hear the current version.'
            : `The text of ${staleParts.map(s => (SECTION_LABEL[s.section] ?? s.section).toLowerCase()).join(', ')} changed after it was narrated. Redo ${staleParts.length === 1 ? 'that part' : 'those parts'} so listeners hear the current version.`}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-0 basis-full flex-col gap-1.5">
          <label htmlFor="voice" className="text-[13px] font-medium text-ink-2">Voice</label>
          <select id="voice" value={voiceId} onChange={e => setVoiceId(e.target.value)} disabled={generating} className={`${field} h-9 py-0`}>
            <option value="">{defaults?.voiceName ? `Default (${defaults.voiceName})` : 'Default (take turns)'}</option>
            {voices.map(v => <option key={v.voiceId} value={v.voiceId}>{v.name}</option>)}
          </select>
        </div>
        <div className="flex min-w-0 basis-full flex-col gap-1.5">
          <label htmlFor="model" className="text-[13px] font-medium text-ink-2">Model</label>
          <select id="model" value={modelId} onChange={e => setModelId(e.target.value)} disabled={generating} className={`${field} h-9 py-0`}>
            <option value="">{defaults ? `Default (${modelName(defaults.modelId)})` : 'Default'}</option>
            {TTS_MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <button type="button" onClick={generateAll} disabled={generating} className={btn(hasAny ? 'default' : 'primary')}>
          {generating && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {hasAny ? 'Regenerate all' : 'Generate'}
        </button>
      </div>

      <ul className="flex flex-col border-t border-rule">
        {sections.map(s => {
          const isEditing = editing === s.section;
          const failed = s.status === 'FAILED';
          const working = s.status === 'GENERATING';
          return (
            <li key={s.section} className="flex flex-col gap-2 border-b border-rule py-2.5">
              <div className="flex items-center gap-2">
                {s.audioUrl ? (
                  <button
                    type="button"
                    onClick={() => togglePlay(s.audioUrl)}
                    aria-label={`${playing === s.audioUrl ? 'Pause' : 'Play'} ${SECTION_LABEL[s.section] ?? s.section}`}
                    className="grid h-8 w-8 flex-none place-items-center rounded-full border border-rule-2 text-ink hover:bg-paper"
                  >
                    {playing === s.audioUrl ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                  </button>
                ) : (
                  <span className="h-8 w-8 flex-none" aria-hidden="true" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14px] font-medium">
                    {SECTION_LABEL[s.section] ?? s.section}
                    {s.isOverridden && <span className="ml-1.5 text-[13px] font-normal text-ink-2">(edited script)</span>}
                  </span>
                  <span className={`tnum text-[13px] ${failed ? 'text-bad' : s.isStale ? 'text-attn' : 'text-ink-2'}`}>
                    {working ? 'Generating…' : failed ? 'Failed' : s.status === 'READY' ? `${formatDuration(s.audioDuration)}${s.isStale ? ' · out of date' : ''}` : 'Not generated'}
                  </span>
                </span>
                <button type="button" onClick={() => { setEditing(isEditing ? null : s.section); setEditText(s.scriptText); }} className={btn('ghost', 'sm', 'px-2')}>
                  Script
                </button>
                {s.section === 'SCRIPTURE' && (
                  <button type="button" onClick={refreshScripture} disabled={generating} title="Fetch the verses again, reset the script and re-voice it" className={btn('ghost', 'sm', 'px-2')}>
                    Refresh
                  </button>
                )}
                <button type="button" onClick={() => regenerate(s.section)} disabled={generating} className={btn('ghost', 'sm', 'px-2')}>
                  Redo
                </button>
              </div>
              {failed && s.errorMessage && <p className="pl-10 text-[13px] text-bad">{s.errorMessage}</p>}
              {isEditing && (
                <div className="flex flex-col gap-2 pl-10">
                  <label htmlFor={`script-${s.section}`} className="sr-only">Script for {SECTION_LABEL[s.section]}</label>
                  <textarea id={`script-${s.section}`} rows={6} value={editText} onChange={e => setEditText(e.target.value)} className={`${field} text-[14px] leading-relaxed`} />
                  <p className={hint}>This is exactly what the narrator reads. {s.characters.toLocaleString()} characters.</p>
                  <div className="flex flex-wrap justify-end gap-2">
                    {s.isOverridden && (
                      <button type="button" onClick={() => saveScript(s.section, '')} disabled={savingScript} className={btn('ghost', 'sm')}>Use devotional text</button>
                    )}
                    <button type="button" onClick={() => setEditing(null)} className={btn('default', 'sm')}>Cancel</button>
                    <button type="button" onClick={() => saveScript(s.section, editText)} disabled={savingScript} className={btn('primary', 'sm')}>
                      {savingScript && <Loader2 size={13} className="animate-spin" aria-hidden="true" />} Save script
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {hasAny && (
        <button type="button" onClick={() => setConfirmDelete(true)} className="self-start text-[13px] text-ink-2 underline underline-offset-2 hover:text-bad">
          Delete this devotional’s audio
        </button>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete the narration?"
          body="The audio files are removed from storage and the devotional shows text only until you generate it again."
          confirmLabel="Delete audio"
          busy={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={deleteAll}
        />
      )}
    </div>
  );
}
