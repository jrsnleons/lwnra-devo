"use client";

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { btn, field, hint } from '../ui';

interface Parsed {
  title?: string;
  scripture?: string;
  reflectionQuestions?: string[];
  content?: string;
  prayer?: string;
}

function Field({ name, children, empty }: { name: string; children: React.ReactNode; empty: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-b border-rule py-3 last:border-b-0">
      <dt className="text-[13px] font-medium text-ink-2">{name}</dt>
      <dd className={empty ? 'font-medium text-attn' : 'text-ink'}>{empty ? 'Not found' : children}</dd>
    </div>
  );
}

/** Runs the same parser the nightly sync uses on pasted post text. Saves nothing. */
export default function ParserTester() {
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Parsed | null>(null);
  const [error, setError] = useState('');

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!raw.trim()) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/admin/test-parser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: raw }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) setResult(data.devotional);
      else setError(data.error || 'The post could not be read.');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const questions = result?.reflectionQuestions ?? [];

  return (
    <div className="flex flex-wrap items-start gap-6">
      <form onSubmit={run} className="flex min-w-0 flex-[1_1_360px] flex-col gap-3">
        <label htmlFor="parser-raw" className="sr-only">Facebook post text</label>
        <textarea
          id="parser-raw"
          rows={14}
          value={raw}
          onChange={e => setRaw(e.target.value)}
          placeholder="Paste the whole Facebook post here."
          aria-describedby="parser-hint"
          className={`${field} font-mono text-[13px] leading-relaxed`}
        />
        <p id="parser-hint" className={hint}>
          The sync looks for a “Read …” passage line, a REFLECT &amp; APPLY section and a closing prayer. Nothing is saved.
        </p>
        <div>
          <button type="submit" disabled={busy || !raw.trim()} className={btn('primary')}>
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            Test the post
          </button>
        </div>
      </form>

      <div className="min-w-0 flex-[1_1_360px]" aria-live="polite">
        {error ? (
          <div className="rounded-lg border border-[#ecc2bd] bg-bad-wash px-4 py-3 text-[14px] text-bad">{error}</div>
        ) : result ? (
          <dl className="rounded-lg border border-rule bg-surface px-4">
            <Field name="Title" empty={!result.title}><span className="font-reading text-[16px]">{result.title}</span></Field>
            <Field name="Passage" empty={!result.scripture}>{result.scripture}</Field>
            <Field name={`Questions (${questions.length})`} empty={questions.length === 0}>
              <ol className="flex list-decimal flex-col gap-1 pl-5">
                {questions.map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </Field>
            <Field name="Reflection" empty={!result.content}>
              <p className="line-clamp-6 whitespace-pre-wrap font-reading text-[15px]">{result.content}</p>
            </Field>
            <Field name="Prayer" empty={!result.prayer}>
              <p className="whitespace-pre-wrap font-reading text-[15px]">{result.prayer}</p>
            </Field>
          </dl>
        ) : (
          <div className="rounded-lg border border-dashed border-rule-2 px-6 py-10 text-center text-[14px] text-ink-2">
            What the sync would take from the post shows here.
          </div>
        )}
      </div>
    </div>
  );
}
