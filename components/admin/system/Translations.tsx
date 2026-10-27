"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, X } from 'lucide-react';
import { useToast } from '../Toast';
import { btn, field, hint, label } from '../ui';
import { PROVIDERS, REQUIRED_TRANSLATION, type ProviderId } from '@/lib/translations';

async function call(body: Record<string, unknown>): Promise<{ success: boolean; error?: string }> {
  const res = await fetch('/api/admin/translations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { success: res.ok && data.success !== false, error: data.error };
}

/** Add or remove the Bible translations readers can pick, and choose who supplies the text. */
export default function Translations({ translations, provider }: { translations: string[]; provider: ProviderId }) {
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [switching, setSwitching] = useState<{ id: ProviderId; unavailable: string[] } | null>(null);

  const run = async (key: string, body: Record<string, unknown>, done: string) => {
    setBusy(key);
    try {
      const result = await call(body);
      if (!result.success) throw new Error(result.error);
      toast(done, 'success');
      router.refresh();
      return true;
    } catch (err) {
      toast(err instanceof Error && err.message ? err.message : 'Could not save. Try again.', 'error');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = code.trim().toUpperCase();
    if (!value) return;
    if (await run('add', { action: 'add', code: value }, `${value} added. Use “Fill missing verses” under Connections to fetch it for past devotionals.`)) setCode('');
  };

  const choose = async (id: ProviderId) => {
    if (id === provider) return;
    setBusy('provider');
    try {
      // Check the translations on the other provider first, so a switch can't quietly break the reader.
      const checks = await Promise.all(translations.map(async t => ({ t, ok: (await call({ action: 'test', code: t, provider: id })).success })));
      const unavailable = checks.filter(c => !c.ok).map(c => c.t);
      if (unavailable.length > 0) {
        setSwitching({ id, unavailable });
        return;
      }
      // ESV is checked even if it was somehow missing from the list.
      if (!translations.includes(REQUIRED_TRANSLATION) && !(await call({ action: 'test', code: REQUIRED_TRANSLATION, provider: id })).success) {
        setSwitching({ id, unavailable: [REQUIRED_TRANSLATION] });
        return;
      }
    } finally {
      setBusy(null);
    }
    await run('provider', { action: 'provider', provider: id }, `Now using ${PROVIDERS.find(p => p.id === id)?.name}.`);
  };

  const confirmSwitch = async () => {
    if (!switching) return;
    if (await run('provider', { action: 'provider', provider: switching.id }, `Now using ${PROVIDERS.find(p => p.id === switching.id)?.name}.`)) setSwitching(null);
  };

  return (
    <div className="flex flex-col gap-6 rounded-lg border border-rule bg-surface p-5">
      <div className="flex flex-col gap-2">
        <h3 className={label}>Translations readers can choose</h3>
        <ul className="flex flex-wrap gap-2">
          {translations.map(t => (
            <li key={t} className="flex items-center gap-1 rounded-md border border-rule-2 bg-white py-1 pl-3 pr-1 text-[14px] font-medium text-ink">
              {t}
              {t === REQUIRED_TRANSLATION ? (
                <span className="mr-2 text-[12px] font-normal text-ink-2" title="Narration and the reader depend on ESV, so it can’t be removed">required</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setRemoving(t)}
                  disabled={busy !== null}
                  aria-label={`Remove ${t}`}
                  title={`Remove ${t}`}
                  className="flex h-7 w-7 items-center justify-center rounded text-ink-2 hover:bg-neutral-wash hover:text-ink disabled:opacity-40"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>

        {removing && (
          <div role="alertdialog" aria-label={`Remove ${removing}`} className="flex flex-col gap-3 rounded-md border border-[#e6b9a3] bg-attn-wash p-4">
            <p className="text-[14px] text-ink">
              Stop offering <strong>{removing}</strong>? Readers will no longer see it.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => { if (await run('remove', { action: 'remove', code: removing }, `${removing} removed.`)) setRemoving(null); }}
                className={btn('default', 'sm')}
              >
                {busy === 'remove' && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                Remove, keep saved text
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => { if (await run('remove', { action: 'remove', code: removing, deleteText: true }, `${removing} removed and its saved text deleted.`)) setRemoving(null); }}
                className={btn('danger', 'sm')}
              >
                Remove and delete saved text
              </button>
              <button type="button" onClick={() => setRemoving(null)} className={btn('ghost', 'sm')}>Cancel</button>
            </div>
            <p className={hint}>Keeping the saved text means adding {removing} back later is instant. Deleting it cannot be undone.</p>
          </div>
        )}

        <form onSubmit={add} className="mt-1 flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="translation-code" className="text-[14px] text-ink-2">Add a translation</label>
            <input
              id="translation-code"
              value={code}
              onChange={e => setCode(e.target.value)}
              maxLength={12}
              placeholder="e.g. NKJV"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className={`${field} w-40 uppercase`}
            />
          </div>
          <button type="submit" disabled={!code.trim() || busy !== null} className={btn('primary')}>
            {busy === 'add' ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            {busy === 'add' ? 'Checking…' : 'Add'}
          </button>
        </form>
        <p className={hint}>Use the version’s short code. It is checked against the provider below before it is added.</p>
      </div>

      <fieldset className="flex flex-col gap-2" disabled={busy !== null}>
        <legend className={`${label} mb-1`}>Where the text comes from</legend>
        {PROVIDERS.map(p => (
          <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-rule-2 bg-white p-3 has-[:checked]:border-ink">
            <input
              type="radio"
              name="bible-provider"
              checked={provider === p.id}
              onChange={() => choose(p.id)}
              className="mt-1"
            />
            <span className="flex flex-col gap-0.5">
              <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                {p.name}
                {busy === 'provider' && provider !== p.id && <Loader2 size={13} className="animate-spin text-ink-2" aria-hidden="true" />}
              </span>
              <span className={hint}>{p.note}</span>
            </span>
          </label>
        ))}

        {switching && (
          <div role="alertdialog" aria-label="Switch provider" className="flex flex-col gap-3 rounded-md border border-[#e6b9a3] bg-attn-wash p-4">
            <p className="text-[14px] text-ink">
              {PROVIDERS.find(p => p.id === switching.id)?.name} could not load {switching.unavailable.join(', ')}. New devotionals would be missing {switching.unavailable.length === 1 ? 'it' : 'them'}; text already saved is not affected.
            </p>
            <div className="flex gap-2">
              {switching.unavailable.includes(REQUIRED_TRANSLATION) ? (
                <p className="text-[13px] text-ink-2 self-center">ESV is required, so this switch isn’t allowed.</p>
              ) : (
                <button type="button" onClick={confirmSwitch} disabled={busy !== null} className={btn('default', 'sm')}>Switch anyway</button>
              )}
              <button type="button" onClick={() => setSwitching(null)} className={btn('ghost', 'sm')}>Cancel</button>
            </div>
          </div>
        )}
        <p className={hint}>The provider is used for new devotionals, “Fetch verses” in the editor, and the reader’s passage lookup.</p>
      </fieldset>
    </div>
  );
}
