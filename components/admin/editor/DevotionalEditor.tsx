"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, ChevronLeft, DownloadCloud, Loader2, Trash2 } from 'lucide-react';
import type { EditableDevotional } from '@/lib/admin/data';
import { publishState } from '@/lib/admin/status';
import { fromManilaInput, manilaDayKey, manilaTimeInput } from '@/lib/format/manila';
import { longDayLabel, timeLabel } from '@/lib/admin/format';
import AudioManagementPanel from '../AudioManagementPanel';
import { useToast } from '../Toast';
import { btn, field, hint, label, Tag } from '../ui';
import { previewPath } from '@/lib/links';

interface FormState {
  title: string;
  scripture: string;
  translations: Record<string, string>;
  content: string;
  questions: string;
  prayer: string;
  dayKey: string;
  dayTime: string;
  visibility: 'live' | 'scheduled';
  publishDay: string;
  publishTime: string;
}

const DEFAULT_TIME = '04:00';

function initialState(d: EditableDevotional | null, newDay: string, todayKey: string): FormState {
  if (!d) {
    const future = newDay > todayKey;
    return {
      title: '', scripture: '', translations: {}, content: '', questions: '', prayer: '',
      dayKey: newDay,
      dayTime: DEFAULT_TIME,
      visibility: future ? 'scheduled' : 'live',
      publishDay: newDay,
      publishTime: DEFAULT_TIME,
    };
  }
  return {
    title: d.title,
    scripture: d.scripture,
    translations: { ...d.translations },
    content: d.content,
    questions: d.reflectionQuestions.join('\n'),
    prayer: d.prayer,
    dayKey: manilaDayKey(d.createdTime),
    dayTime: manilaTimeInput(d.createdTime),
    visibility: d.publishAt ? 'scheduled' : 'live',
    publishDay: d.publishAt ? manilaDayKey(d.publishAt) : manilaDayKey(d.createdTime),
    publishTime: d.publishAt ? manilaTimeInput(d.publishAt) : DEFAULT_TIME,
  };
}

export default function DevotionalEditor({
  devotional,
  newDay,
  todayKey,
  translationCodes,
}: {
  devotional: EditableDevotional | null;
  /** The translations the admin offers, in order. */
  translationCodes: string[];
  /** For a new devotional: the day it is for. */
  newDay: string;
  todayKey: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const isNew = !devotional;

  const [saved, setSaved] = useState<FormState>(() => initialState(devotional, newDay, todayKey));
  const [form, setForm] = useState<FormState>(saved);
  // Read the clock once per mount; render must stay pure. Saving remounts the form.
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<string>(translationCodes[0]);
  const [saving, setSaving] = useState(false);
  const [fetchingVerses, setFetchingVerses] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'title' | 'content' | 'prayer', string>>>({});

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm(f => ({ ...f, [key]: value }));

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const scheduledAt = form.visibility === 'scheduled' ? fromManilaInput(form.publishDay, form.publishTime) : null;
  const willBe = publishState(scheduledAt, now);

  const save = useCallback(async () => {
    const nextErrors: typeof errors = {};
    if (!form.title.trim()) nextErrors.title = 'Give the devotional a title.';
    if (!form.content.trim()) nextErrors.content = 'The reflection cannot be empty.';
    if (!form.prayer.trim()) nextErrors.prayer = 'Add the closing prayer.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast('Some required fields are empty.', 'error');
      return;
    }

    setSaving(true);
    const createdTime = fromManilaInput(form.dayKey, form.dayTime).toISOString();
    const publishAt = form.visibility === 'scheduled' ? fromManilaInput(form.publishDay, form.publishTime).toISOString() : null;
    const translations = Object.fromEntries(Object.entries(form.translations).filter(([, v]) => v.trim()));
    const payload = {
      title: form.title.trim(),
      scripture: form.scripture.trim(),
      content: form.content,
      prayer: form.prayer,
      reflectionQuestions: form.questions.split('\n').map(q => q.trim()).filter(Boolean),
      createdTime,
      publishAt,
    };

    try {
      if (isNew) {
        const res = await fetch('/api/admin/create-devotional', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Could not create the devotional.');
        // Verse text typed in by hand is saved with a follow-up edit; otherwise
        // the server fetches the translations from the reference on its own.
        if (Object.keys(translations).length > 0) {
          await fetch('/api/admin/edit-devotional', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: data.devotional.id, ...payload, scriptureVersesRecord: translations }),
          });
        }
        setSaved(form);
        toast('Devotional created.', 'success');
        router.replace(`/admin/devotionals/${encodeURIComponent(data.devotional.id)}`);
        router.refresh();
      } else {
        const res = await fetch('/api/admin/edit-devotional', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: devotional!.id, ...payload, scriptureVersesRecord: translations }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Could not save.');
        setSaved(form);
        toast('Saved.', 'success');
        router.refresh();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save.', 'error');
    } finally {
      setSaving(false);
    }
  }, [form, isNew, devotional, router, toast]);

  // Ctrl/Cmd + S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!saving) save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, saving]);

  const fetchVerses = async () => {
    if (!form.scripture.trim()) return;
    setFetchingVerses(true);
    try {
      const res = await fetch('/api/admin/scrape-devotional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: form.scripture.trim() }),
      });
      const data = await res.json();
      if (!data.success) {
        toast(data.error || 'No verses were found for that passage.', 'error');
        return;
      }
      setForm(f => ({ ...f, translations: { ...f.translations, ...data.verses } }));
      const failed = Object.keys(data.errors || {});
      toast(
        failed.length > 0
          ? `Filled ${Object.keys(data.verses).join(', ')}. ${failed.join(', ')} could not be found. Save to keep them.`
          : `Filled ${Object.keys(data.verses).join(', ')}. Save to keep them.`,
        failed.length > 0 ? 'info' : 'success',
      );
    } catch {
      toast('Could not reach the Bible service. Try again.', 'error');
    } finally {
      setFetchingVerses(false);
    }
  };

  const remove = async () => {
    if (!devotional) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/admin/delete-devotional', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: devotional.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Could not delete.');
      setSaved(form); // nothing left to lose
      toast(`Deleted “${devotional.title}”.`, 'success');
      router.push('/admin/devotionals');
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete.', 'error');
      setDeleting(false);
    }
  };

  const savedState = devotional ? publishState(devotional.publishAt, now) : null;

  return (
    <div className="flex flex-col gap-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Link href="/admin/devotionals" className="inline-flex items-center gap-1 text-[14px] text-ink-2 no-underline hover:text-ink">
            <ChevronLeft size={16} aria-hidden="true" /> Devotionals
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-reading text-[26px] font-medium leading-tight text-ink">
              {isNew ? 'New devotional' : saved.title || 'Untitled'}
            </h1>
            {savedState && <Tag tone={savedState === 'published' ? 'ok' : 'outline'}>{savedState === 'published' ? 'Published' : 'Scheduled'}</Tag>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span aria-live="polite" className="text-[14px] text-ink-2">{dirty ? 'Unsaved changes' : isNew ? '' : 'All changes saved'}</span>
          {!isNew && savedState === 'published' && (
            <a href={previewPath(devotional!.id)} target="_blank" rel="noopener noreferrer" className={btn('default')}>
              View on site <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          )}
          <button type="button" onClick={save} disabled={saving || (!dirty && !isNew)} className={btn('primary')}>
            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {saving ? 'Saving…' : isNew ? 'Create' : 'Save'}
            <kbd className="hidden rounded font-[inherit] border border-[#5a5248] px-1.5 text-[12px] text-[#d9cfbf] sm:inline">Ctrl S</kbd>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-8">
        {/* Form */}
        <form
          onSubmit={e => { e.preventDefault(); save(); }}
          className="flex min-w-0 max-w-[720px] flex-[3_1_520px] flex-col gap-6"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="title" className={label}>Title</label>
            <input
              id="title"
              value={form.title}
              onChange={e => set('title', e.target.value)}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'title-err' : undefined}
              className={`${field} font-reading text-[18px]`}
            />
            {errors.title && <p id="title-err" className="text-[13px] text-bad">{errors.title}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="passage" className={label}>Passage</label>
            <div className="flex gap-2">
              <input
                id="passage"
                value={form.scripture}
                onChange={e => set('scripture', e.target.value)}
                placeholder="e.g. Isaiah 40:28-31"
                className={field}
              />
              <button type="button" onClick={fetchVerses} disabled={fetchingVerses || !form.scripture.trim()} className={btn('default', 'md', 'h-[38px]')}>
                {fetchingVerses ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <DownloadCloud size={15} aria-hidden="true" />}
                Fetch verses
              </button>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className={`${label} mb-2`}>Scripture text</legend>
            <div role="tablist" aria-label="Translation" className="flex gap-1 border-b border-rule">
              {translationCodes.map(t => {
                const on = tab === t;
                const empty = !form.translations[t]?.trim();
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    id={`tab-${t}`}
                    aria-selected={on}
                    aria-controls="verse-panel"
                    onClick={() => setTab(t)}
                    className={`-mb-px flex h-9 items-center gap-1.5 border-b-2 px-3 text-[14px] font-medium ${
                      on ? 'border-ink text-ink' : 'border-transparent text-ink-2 hover:text-ink'
                    }`}
                  >
                    {t}
                    {empty && <span className="text-[13px] font-normal text-attn">missing</span>}
                  </button>
                );
              })}
            </div>
            <textarea
              id="verse-panel"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              rows={6}
              value={form.translations[tab] || ''}
              onChange={e => setForm(f => ({ ...f, translations: { ...f.translations, [tab]: e.target.value } }))}
              placeholder={`Paste the ${tab} text, or use Fetch verses.`}
              className={`${field} font-reading text-[16px] leading-relaxed`}
            />
          </fieldset>

          <div className="flex flex-col gap-2">
            <label htmlFor="content" className={label}>Reflection</label>
            <textarea
              id="content"
              rows={12}
              value={form.content}
              onChange={e => set('content', e.target.value)}
              aria-invalid={!!errors.content}
              aria-describedby={errors.content ? 'content-err' : 'content-hint'}
              className={`${field} font-reading text-[16px] leading-relaxed`}
            />
            {errors.content
              ? <p id="content-err" className="text-[13px] text-bad">{errors.content}</p>
              : <p id="content-hint" className={hint}>Leave a blank line between paragraphs.</p>}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="questions" className={label}>Questions</label>
            <textarea
              id="questions"
              rows={4}
              value={form.questions}
              onChange={e => set('questions', e.target.value)}
              aria-describedby="questions-hint"
              className={`${field} font-reading text-[16px] leading-relaxed`}
            />
            <p id="questions-hint" className={hint}>One per line. Start a line with “Apply:” for an action step.</p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="prayer" className={label}>Prayer</label>
            <textarea
              id="prayer"
              rows={5}
              value={form.prayer}
              onChange={e => set('prayer', e.target.value)}
              aria-invalid={!!errors.prayer}
              aria-describedby={errors.prayer ? 'prayer-err' : undefined}
              className={`${field} font-reading text-[16px] italic leading-relaxed`}
            />
            {errors.prayer && <p id="prayer-err" className="text-[13px] text-bad">{errors.prayer}</p>}
          </div>
        </form>

        {/* Rail */}
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 lg:sticky lg:top-6">
          <section aria-labelledby="pub-h" className="flex flex-col gap-4 rounded-lg border border-rule bg-surface p-5">
            <h2 id="pub-h" className="text-[15px] font-semibold">Publishing</h2>

            <div className="flex flex-col gap-2">
              <label htmlFor="day" className={label}>Devotional for</label>
              <input id="day" type="date" value={form.dayKey} onChange={e => e.target.value && set('dayKey', e.target.value)} className={field} />
              <p className={hint}>{longDayLabel(form.dayKey)}. This sets its place in the archive.</p>
            </div>

            <fieldset className="flex flex-col gap-2.5">
              <legend className={`${label} mb-2`}>Goes live</legend>
              <label className="flex items-center gap-2.5 text-[14px]">
                <input
                  type="radio"
                  name="visibility"
                  checked={form.visibility === 'live'}
                  onChange={() => set('visibility', 'live')}
                  className="h-4 w-4 accent-[#2b2620]"
                />
                As soon as it is saved
              </label>
              <label className="flex items-center gap-2.5 text-[14px]">
                <input
                  type="radio"
                  name="visibility"
                  checked={form.visibility === 'scheduled'}
                  onChange={() => setForm(f => ({ ...f, visibility: 'scheduled', publishDay: f.publishDay || f.dayKey }))}
                  className="h-4 w-4 accent-[#2b2620]"
                />
                At a set time
              </label>
              {form.visibility === 'scheduled' && (
                <div className="flex flex-col gap-2 pl-6">
                  <div className="flex gap-2">
                    <label htmlFor="pub-day" className="sr-only">Date</label>
                    <input id="pub-day" type="date" value={form.publishDay} onChange={e => e.target.value && set('publishDay', e.target.value)} className={`${field} min-w-0 flex-1`} />
                    <label htmlFor="pub-time" className="sr-only">Time</label>
                    <input id="pub-time" type="time" value={form.publishTime} onChange={e => e.target.value && set('publishTime', e.target.value)} className={`${field} !w-[120px] flex-none`} />
                  </div>
                  <p className={hint}>Philippine time (UTC+8).</p>
                </div>
              )}
            </fieldset>

            <p className="rounded-md bg-paper px-3 py-2.5 text-[14px] text-ink">
              {form.visibility === 'live' || willBe === 'published'
                ? isNew ? 'It will be live on the site as soon as you create it.' : 'Live on the site once saved.'
                : `Hidden until ${longDayLabel(form.publishDay)} at ${timeLabel(scheduledAt!)}.`}
            </p>
          </section>

          <section aria-labelledby="audio-h" className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-5">
            <h2 id="audio-h" className="text-[15px] font-semibold">Audio</h2>
            {isNew ? (
              <p className={hint}>Create the devotional first, then generate its narration here.</p>
            ) : (
              <AudioManagementPanel devotionalId={devotional!.id} title={devotional!.title} onToast={toast} onStatusChange={() => router.refresh()} />
            )}
          </section>

          {!isNew && (
            <section aria-labelledby="src-h" className="flex flex-col gap-2 rounded-lg border border-rule bg-surface p-5">
              <h2 id="src-h" className="text-[15px] font-semibold">Source</h2>
              {devotional!.permalinkUrl ? (
                <a href={devotional!.permalinkUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[14px] text-gold-ink">
                  Original Facebook post <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              ) : (
                <p className={hint}>Written here in the admin.</p>
              )}
            </section>
          )}

          {!isNew && (
            <button type="button" onClick={() => setConfirmDelete(true)} className={btn('ghost', 'md', 'self-start text-bad hover:text-bad')}>
              <Trash2 size={15} aria-hidden="true" /> Delete devotional
            </button>
          )}
        </aside>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title={`Delete “${devotional!.title}”?`}
          body="It disappears from the site and the archive. Its audio files stay in storage until you remove them from Audio → Files. This cannot be undone."
          confirmLabel="Delete"
          busy={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}

export function ConfirmDialog({
  title, body, confirmLabel, busy, onCancel, onConfirm,
}: {
  title: string; body: string; confirmLabel: string; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={e => { e.preventDefault(); onCancel(); }}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-xl border border-rule bg-surface p-6 text-ink shadow-[0_16px_48px_rgba(43,38,32,0.2)] backdrop:bg-black/40"
    >
      <h2 id="confirm-title" className="font-reading text-[19px] font-medium">{title}</h2>
      <p className="mt-2 text-[14px] text-ink-2">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={btn('default')} autoFocus>Cancel</button>
        <button type="button" onClick={onConfirm} disabled={busy} className={btn('danger')}>
          {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
