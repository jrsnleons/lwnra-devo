"use client";

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Panel, SectionTitle, btn, field, hint } from '../ui';

// The model and voice every new narration uses unless a generation picks its
// own. Saved here, used by the morning sync and the editor alike.

interface Model {
  id: string;
  name: string;
  summary: string;
}

interface Settings {
  modelId: string;
  modelSource: 'admin' | 'environment' | 'built-in';
  voiceId: string | null;
  models: Model[];
}

export default function NarrationDefaults({ onToast }: { onToast: (msg: string, type: 'success' | 'error' | 'info') => void }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [voices, setVoices] = useState<{ voiceId: string; name: string }[]>([]);
  const [modelId, setModelId] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/audio/settings').then(r => (r.ok ? r.json() : Promise.reject())),
      fetch('/api/admin/audio/voices?includeInactive=false').then(r => (r.ok ? r.json() : { voices: [] })),
    ])
      .then(([s, v]: [Settings, { voices: { voiceId: string; name: string }[] }]) => {
        setSettings(s);
        setModelId(s.modelId);
        setVoiceId(s.voiceId ?? '');
        setVoices(v.voices || []);
      })
      .catch(() => setFailed(true));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/audio/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, voiceId: voiceId || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSettings(data);
      onToast('Saved. New narrations will use these.', 'success');
    } catch (err) {
      onToast(err instanceof Error && err.message ? err.message : 'Could not save the narration settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (failed) return <p className={hint}>The narration settings could not be loaded. Reload the page to try again.</p>;
  if (!settings) return <p className={hint}>Loading narration settings…</p>;

  const dirty = modelId !== settings.modelId || voiceId !== (settings.voiceId ?? '');
  const knownModel = settings.models.some(m => m.id === settings.modelId);

  return (
    <section aria-labelledby="narration-h" className="flex flex-col gap-3">
      <SectionTitle id="narration-h">Default narration</SectionTitle>
      <Panel className="flex flex-col gap-5 p-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[14px] font-semibold text-ink">Model</legend>
          {!knownModel && (
            <p className={hint}>
              Currently <code>{settings.modelId}</code>, set in the server environment. Pick one below to manage it here instead.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {settings.models.map(m => (
              <label
                key={m.id}
                className={`flex cursor-pointer gap-3 rounded-md border px-3.5 py-3 ${modelId === m.id ? 'border-gold-ink bg-white' : 'border-rule-2 hover:bg-white'}`}
              >
                <input type="radio" name="model" value={m.id} checked={modelId === m.id} onChange={() => setModelId(m.id)} className="mt-1 accent-[var(--color-gold-ink,#7f5d22)]" />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-medium text-ink">{m.name}</span>
                  <span className="text-[13px] text-ink-2">{m.summary}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex max-w-sm flex-col gap-1.5">
          <label htmlFor="default-voice" className="text-[14px] font-semibold text-ink">Voice</label>
          <select id="default-voice" value={voiceId} onChange={e => setVoiceId(e.target.value)} className={field}>
            <option value="">Take turns between active voices</option>
            {voices.map(v => <option key={v.voiceId} value={v.voiceId}>Always {v.name}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={!dirty || saving} className={btn('primary')}>
            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Save defaults
          </button>
          <p className={hint}>Applies to new narrations, including the morning sync. Existing audio keeps its voice until you regenerate it.</p>
        </div>
      </Panel>
    </section>
  );
}
