"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useToast } from '../Toast';
import { btn, field, hint, Meter, Tag } from '../ui';
import { formatBytes, useServiceStatus, useWorkerUsage } from '../useServiceStatus';
import { FB_TOKEN_LIFETIME_DAYS, FB_TOKEN_WARN_DAYS } from '@/lib/admin/status';
import { shortDate } from '@/lib/admin/format';

async function saveSettings(body: Record<string, string>) {
  const res = await fetch('/api/admin/update-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not save the setting.');
}

function Row({ id, name, status, children, action }: { id?: string; name: string; status: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <li id={id} className="scroll-mt-6 border-b border-rule px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
          <h3 className="text-[15px] font-semibold text-ink">{name}</h3>
          <div className="text-[14px] text-ink-2">{status}</div>
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      {children}
    </li>
  );
}

function Checking() {
  return <span className="text-ink-2">Checking…</span>;
}

export default function Connections({
  tokenDays,
  tokenCreatedAt,
  tokenExpiresAt,
  webhookHint,
  missingVersesCount,
}: {
  tokenDays: number | null;
  tokenCreatedAt: string | null;
  tokenExpiresAt: string | null;
  webhookHint: string | null;
  missingVersesCount: number;
}) {
  const { status, loading } = useServiceStatus();
  const worker = useWorkerUsage();

  return (
    <ul className="rounded-lg border border-rule bg-surface">
      <FacebookRow tokenDays={tokenDays} tokenCreatedAt={tokenCreatedAt} tokenExpiresAt={tokenExpiresAt} />
      <BibleRow missing={missingVersesCount} />

      <Row
        name="Narration"
        status={
          loading ? <Checking /> : status?.elevenlabs.connected ? (
            <>
              ElevenLabs, {status.elevenlabs.tier || 'connected'}. {status.elevenlabs.characterCount.toLocaleString()} of{' '}
              {status.elevenlabs.characterLimit.toLocaleString()} characters used this month.
            </>
          ) : (
            <span className="font-medium text-bad">Not reachable. {status?.elevenlabs.error || 'Check the ElevenLabs key.'}</span>
          )
        }
        action={status?.elevenlabs.connected && status.elevenlabs.usagePct >= 90 ? <Tag tone="attn">Nearly used up</Tag> : undefined}
      >
        {status?.elevenlabs.connected && (
          <div className="mt-3 max-w-[420px]">
            <Meter
              value={status.elevenlabs.usagePct}
              tone={status.elevenlabs.usagePct >= 90 ? 'attn' : 'ink'}
              label={`${Math.round(status.elevenlabs.usagePct)}% of monthly characters used`}
            />
          </div>
        )}
      </Row>

      <Row
        name="Audio storage"
        status={
          loading ? <Checking /> : status?.r2.connected ? (
            <>Cloudflare R2. {formatBytes(status.r2.totalSizeBytes)} of 10 GB free tier, {status.r2.fileCount.toLocaleString()} files.</>
          ) : (
            <span className="font-medium text-bad">Not reachable. {status?.r2.error || 'Check the R2 keys.'}</span>
          )
        }
      >
        {status?.r2.connected && (
          <div className="mt-3 max-w-[420px]">
            <Meter value={status.r2.usagePct} label={`${Math.round(status.r2.usagePct)}% of storage used`} />
          </div>
        )}
      </Row>

      <Row
        name="Audio delivery"
        status={
          worker.loading ? <Checking /> : worker.usage?.configured ? (
            <>
              {worker.usage.requestsToday.toLocaleString()} of {worker.usage.dailyLimit.toLocaleString()} requests today
              {worker.usage.errorsToday > 0 ? `, ${worker.usage.errorsToday} failed` : ''}. Resets at 8:00 AM.
            </>
          ) : (
            <span>Usage is not tracked. {worker.usage?.message || 'Add the Cloudflare account keys to see it.'}</span>
          )
        }
      />

      <DiscordRow hint={webhookHint} />
    </ul>
  );
}

function FacebookRow({ tokenDays, tokenCreatedAt, tokenExpiresAt }: { tokenDays: number | null; tokenCreatedAt: string | null; tokenExpiresAt: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(tokenDays !== null && tokenDays <= FB_TOKEN_WARN_DAYS);
  const [token, setToken] = useState('');
  const [saving, setSaving] = useState(false);

  const tone = tokenDays === null ? 'ink' : tokenDays <= 0 ? 'bad' : tokenDays <= FB_TOKEN_WARN_DAYS ? 'attn' : 'ink';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setSaving(true);
    try {
      await saveSettings({ fbAccessToken: token.trim() });
      setToken('');
      setOpen(false);
      toast(`Facebook access renewed. It lasts ${FB_TOKEN_LIFETIME_DAYS} days.`, 'success');
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the token.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Row
      id="facebook"
      name="Facebook access"
      status={
        tokenDays === null ? (
          'Using the token from the server settings. Its age is not tracked until one is saved here.'
        ) : tokenDays <= 0 ? (
          <span className="font-medium text-bad">Expired on {shortDate(tokenExpiresAt!)}. The nightly sync cannot read new posts.</span>
        ) : (
          <>
            <span className={tone === 'attn' ? 'font-medium text-attn' : ''}>{tokenDays} days left</span>, expires {shortDate(tokenExpiresAt!)}. Renewed{' '}
            {shortDate(tokenCreatedAt!)}.
          </>
        )
      }
      action={
        <button type="button" className={btn(open ? 'ghost' : tone === 'ink' ? 'default' : 'primary', 'sm')} aria-expanded={open} aria-controls="fb-renew" onClick={() => setOpen(o => !o)}>
          {open ? 'Cancel' : 'Renew access'}
        </button>
      }
    >
      {tokenDays !== null && (
        <div className="mt-3 max-w-[420px]">
          <Meter
            value={(Math.max(0, tokenDays) / FB_TOKEN_LIFETIME_DAYS) * 100}
            tone={tone}
            label={`${Math.max(0, tokenDays)} of ${FB_TOKEN_LIFETIME_DAYS} days left`}
          />
        </div>
      )}
      {open && (
        <form id="fb-renew" onSubmit={save} className="mt-4 flex max-w-[620px] flex-col gap-4 border-l-2 border-gold pl-4">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[14px] text-ink">
            <li>
              Open the{' '}
              <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold-ink">
                Graph API Explorer <ExternalLink size={13} aria-hidden="true" />
              </a>{' '}
              and choose the church page.
            </li>
            <li>Generate a page access token that can read the page’s posts.</li>
            <li>
              Paste it into the{' '}
              <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold-ink">
                Access Token Debugger <ExternalLink size={13} aria-hidden="true" />
              </a>{' '}
              and choose Extend Access Token.
            </li>
            <li>Paste the extended token below and save. The {FB_TOKEN_LIFETIME_DAYS}-day count starts again.</li>
          </ol>
          <div className="flex flex-col gap-2">
            <label htmlFor="fb-token" className="text-[14px] font-semibold">New access token</label>
            <input id="fb-token" type="password" autoComplete="off" spellCheck={false} value={token} onChange={e => setToken(e.target.value)} className={`${field} font-mono`} />
          </div>
          <div>
            <button type="submit" disabled={saving || !token.trim()} className={btn('primary')}>
              {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Save token
            </button>
          </div>
        </form>
      )}
    </Row>
  );
}

function BibleRow({ missing }: { missing: number }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/backfill-scriptures', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Filling verses failed.');
      const s = data.stats;
      toast(s ? `Filled ${s.success} devotionals.${s.failed ? ` ${s.failed} could not be filled.` : ''}` : data.message, s?.failed ? 'info' : 'success');
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Filling verses failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Row
      name="Bible text"
      status={
        missing === 0 ? (
          'Every devotional has its text in each translation you offer.'
        ) : (
          <span className="font-medium text-attn">
            {missing === 1 ? 'One devotional is' : `${missing} devotionals are`} missing at least one translation.
          </span>
        )
      }
      action={
        missing > 0 ? (
          <button type="button" onClick={run} disabled={busy} className={btn('default', 'sm')}>
            {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {busy ? 'Filling…' : 'Fill missing verses'}
          </button>
        ) : undefined
      }
    />
  );
}

function DiscordRow({ hint: endsWith }: { hint: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (value: string) => {
    setBusy(true);
    try {
      await saveSettings({ discordWebhookUrl: value });
      setEditing(false);
      setUrl('');
      toast(value ? 'Alerts will go to the new Discord channel.' : 'Discord alerts are off.', 'success');
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the webhook.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Row
      name="Discord alerts"
      status={endsWith ? <>Sync failures are posted to the webhook ending in <span className="font-mono">…{endsWith}</span>.</> : 'Off. Sync failures are only shown here.'}
      action={
        editing ? undefined : (
          <>
            <button type="button" className={btn('default', 'sm')} onClick={() => setEditing(true)}>
              {endsWith ? 'Change' : 'Set up'}
            </button>
            {endsWith && (
              <button type="button" className={btn('ghost', 'sm')} disabled={busy} onClick={() => save('')}>
                Turn off
              </button>
            )}
          </>
        )
      }
    >
      {editing && (
        <form
          onSubmit={e => {
            e.preventDefault();
            if (url.trim()) save(url.trim());
          }}
          className="mt-4 flex max-w-[620px] flex-col gap-3"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="discord-url" className="text-[14px] font-semibold">Webhook URL</label>
            <input
              id="discord-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://discord.com/api/webhooks/…"
              value={url}
              onChange={e => setUrl(e.target.value)}
              aria-describedby="discord-hint"
              className={`${field} font-mono`}
            />
            <p id="discord-hint" className={hint}>In Discord: channel settings, Integrations, Webhooks, Copy Webhook URL.</p>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !url.trim()} className={btn('primary', 'sm')}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              Save webhook
            </button>
            <button type="button" className={btn('ghost', 'sm')} onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      )}
    </Row>
  );
}
