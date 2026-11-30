import { prisma } from '@/lib/db';
import { getBibleSettings } from '@/lib/services/translationSettings';
import { addDays, manilaDayKey, manilaDayStart, mondayOf } from '@/lib/format/manila';
import { asStringList } from '@/lib/stringList';
import {
  audioState,
  missingTranslations,
  publishState,
  tokenDaysLeft,
  tokenExpiry,
  tokenNeverExpires,
  FB_TOKEN_WARN_DAYS,
  type AudioState,
  type PublishState,
} from './status';

// Server-side reads for the admin. Each page asks only for what it shows, so
// no screen loads the whole archive.

const summarySelect = {
  id: true,
  title: true,
  scripture: true,
  createdTime: true,
  publishAt: true,
  audioStatus: true,
  audioSections: { select: { status: true, audioDuration: true } },
  scriptureVerses: { select: { translation: true } },
} as const;

export interface DevotionalSummary {
  id: string;
  title: string;
  scripture: string;
  dayKey: string;
  createdTime: string;
  publishAt: string | null;
  state: PublishState;
  audio: AudioState;
  audioSeconds: number;
  audioReadySections: number;
  audioTotalSections: number;
  missing: string[];
}

type SummaryRow = {
  id: string;
  title: string;
  scripture: string;
  createdTime: Date;
  publishAt: Date | null;
  audioStatus: string | null;
  audioSections: { status: string; audioDuration: number }[];
  scriptureVerses: { translation: string }[];
};

function toSummary(row: SummaryRow, now: number, expected: string[]): DevotionalSummary {
  const ready = row.audioSections.filter(s => s.status === 'READY');
  return {
    id: row.id,
    title: row.title,
    scripture: row.scripture,
    dayKey: manilaDayKey(row.createdTime),
    createdTime: row.createdTime.toISOString(),
    publishAt: row.publishAt ? row.publishAt.toISOString() : null,
    state: publishState(row.publishAt, now),
    audio: audioState(row.audioStatus),
    audioSeconds: ready.reduce((sum, s) => sum + (s.audioDuration || 0), 0),
    audioReadySections: ready.length,
    audioTotalSections: row.audioSections.length,
    missing: missingTranslations(row.scriptureVerses.map(v => v.translation), expected),
  };
}

async function getMeta(keys: string[]): Promise<Record<string, string>> {
  const rows = await prisma.systemMeta.findMany({ where: { key: { in: keys } } });
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

// ─── Today ──────────────────────────────────────────────────────────────────

export type AttentionKind = 'token' | 'empty-days' | 'audio-failed' | 'audio-missing' | 'sync-failed' | 'verses-missing';

export interface AttentionItem {
  kind: AttentionKind;
  title: string;
  detail: string;
  /** Devotional the item is about, when there is one. */
  devotionalId?: string;
  /** For empty days: the first empty day, to prefill the editor. */
  dayKey?: string;
  /** For failed audio: sections to generate again. */
  sections?: string[];
}

export interface WeekDay {
  dayKey: string;
  devotional: DevotionalSummary | null;
}

export interface TodayData {
  todayKey: string;
  week: WeekDay[];
  attention: AttentionItem[];
  latestPush: { title: string; recipients: number; delivered: number; clicked: number; createdAt: string; avgOpenRate: number | null } | null;
  lastSync: { status: string; triggeredAt: string; postsSynced: number } | null;
  tokenDays: number | null;
  tokenNeverExpires: boolean;
  totalDevotionals: number;
}

export async function getTodayData(now = Date.now()): Promise<TodayData> {
  const todayKey = manilaDayKey(now);
  const monday = mondayOf(todayKey);
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  // Look a week ahead from today as well, so Sunday's view still warns about Monday.
  const lookaheadEnd = addDays(todayKey, 7) > addDays(monday, 7) ? addDays(todayKey, 7) : addDays(monday, 7);

  const [rows, recentProblems, meta, lastSync, pushes, totalDevotionals, bible] = await Promise.all([
    prisma.devotional.findMany({
      where: { createdTime: { gte: manilaDayStart(monday), lt: manilaDayStart(lookaheadEnd) } },
      select: summarySelect,
      orderBy: { createdTime: 'asc' },
    }),
    prisma.devotional.findMany({
      where: {
        audioStatus: { in: ['FAILED', 'PARTIAL'] },
        createdTime: { gte: manilaDayStart(addDays(todayKey, -14)) },
      },
      select: {
        id: true, title: true, createdTime: true,
        audioSections: { where: { status: 'FAILED' }, select: { section: true, errorMessage: true } },
      },
      orderBy: { createdTime: 'desc' },
      take: 5,
    }),
    getMeta(['FB_TOKEN_CREATED_AT', 'FB_TOKEN_EXPIRES_AT']),
    prisma.cronLog.findFirst({ orderBy: { triggeredAt: 'desc' } }),
    prisma.pushCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.devotional.count(),
    getBibleSettings(),
  ]);

  const summaries = rows.map(r => toSummary(r, now, bible.translations));
  const byDay = new Map<string, DevotionalSummary>();
  for (const s of summaries) if (!byDay.has(s.dayKey)) byDay.set(s.dayKey, s);

  const week = weekKeys.map(dayKey => ({ dayKey, devotional: byDay.get(dayKey) ?? null }));
  const attention: AttentionItem[] = [];

  const tokenDays = tokenDaysLeft(meta.FB_TOKEN_CREATED_AT, now, meta.FB_TOKEN_EXPIRES_AT);
  if (tokenDays !== null && tokenDays <= FB_TOKEN_WARN_DAYS) {
    const expiry = tokenExpiry(meta.FB_TOKEN_CREATED_AT, meta.FB_TOKEN_EXPIRES_AT)!;
    const when = expiry.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
    attention.push(tokenDays <= 0
      ? { kind: 'token', title: 'Facebook access has expired', detail: 'The nightly sync cannot read new posts until access is renewed.' }
      : { kind: 'token', title: `Facebook access expires in ${tokenDays} ${tokenDays === 1 ? 'day' : 'days'}`, detail: `After ${when} the 4:15 AM sync stops pulling new posts.` });
  }

  if (lastSync && lastSync.status !== 'SUCCESS') {
    attention.push({ kind: 'sync-failed', title: 'Last night’s sync failed', detail: 'No new posts were read. The System page says why.' });
  }

  const upcomingKeys = Array.from({ length: 7 }, (_, i) => addDays(todayKey, i));
  const emptyKeys = upcomingKeys.filter(k => !byDay.has(k));
  if (emptyKeys.length > 0) {
    const names = emptyKeys.map(k => manilaDayStart(k).toLocaleDateString('en-PH', { weekday: 'long', timeZone: 'Asia/Manila' }));
    const label = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.length} of the next 7 days`;
    attention.push({
      kind: 'empty-days',
      title: `${label} ${names.length === 1 ? 'has' : 'have'} no devotional`,
      detail: 'If they are posted on Facebook first, the nightly sync will pick them up.',
      dayKey: emptyKeys[0],
    });
  }

  for (const p of recentProblems) {
    const failed = p.audioSections.map(s => s.section);
    const dateLabel = p.createdTime.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
    const sectionLabel = failed.length === 1 ? `the ${failed[0].toLowerCase()} section` : failed.length > 1 ? `${failed.length} sections` : 'some sections';
    attention.push({
      kind: 'audio-failed',
      title: `Audio failed for “${p.title}”`,
      detail: `${dateLabel} · Narration did not finish for ${sectionLabel}.`,
      devotionalId: p.id,
      sections: failed,
    });
  }

  for (const s of summaries) {
    if (s.dayKey < todayKey) continue;
    if (s.audio === 'none') {
      attention.push({
        kind: 'audio-missing',
        title: `“${s.title}” has no audio yet`,
        detail: s.state === 'scheduled' && s.publishAt
          ? `Goes live ${new Date(s.publishAt).toLocaleString('en-PH', { weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })}.`
          : 'Listeners will only see the text until narration is generated.',
        devotionalId: s.id,
      });
    }
    if (s.missing.length > 0) {
      attention.push({
        kind: 'verses-missing',
        title: `“${s.title}” is missing ${s.missing.join(' and ')}`,
        detail: 'Readers who chose that translation will see the reference only.',
        devotionalId: s.id,
      });
    }
  }

  const latest = pushes[0];
  const delivered = pushes.reduce((n, p) => n + p.delivered, 0);
  const clicked = pushes.reduce((n, p) => n + p.clicked, 0);

  return {
    todayKey,
    week,
    attention,
    latestPush: latest
      ? {
          title: latest.title,
          recipients: latest.recipients,
          delivered: latest.delivered,
          clicked: latest.clicked,
          createdAt: latest.createdAt.toISOString(),
          avgOpenRate: delivered > 0 ? clicked / delivered : null,
        }
      : null,
    lastSync: lastSync
      ? { status: lastSync.status, triggeredAt: lastSync.triggeredAt.toISOString(), postsSynced: lastSync.postsSynced }
      : null,
    tokenDays,
    tokenNeverExpires: tokenNeverExpires(meta.FB_TOKEN_EXPIRES_AT),
    totalDevotionals,
  };
}

/** Whether the System nav item should carry a dot. Cheap enough for every page. */
export async function getSystemNeedsAttention(now = Date.now()): Promise<boolean> {
  try {
    const [meta, lastSync] = await Promise.all([
      getMeta(['FB_TOKEN_CREATED_AT', 'FB_TOKEN_EXPIRES_AT']),
      prisma.cronLog.findFirst({ orderBy: { triggeredAt: 'desc' }, select: { status: true } }),
    ]);
    const days = tokenDaysLeft(meta.FB_TOKEN_CREATED_AT, now, meta.FB_TOKEN_EXPIRES_AT);
    return (days !== null && days <= FB_TOKEN_WARN_DAYS) || (!!lastSync && lastSync.status !== 'SUCCESS');
  } catch {
    return false;
  }
}

// ─── Devotionals list ───────────────────────────────────────────────────────

export type ListFilter = 'all' | 'scheduled' | 'attention';
export const PAGE_SIZE = 25;

export interface DevotionalsPage {
  rows: DevotionalSummary[];
  /** The translations the site offers, for the "all there" label. */
  translations: string[];
  total: number;
  page: number;
  pageCount: number;
  counts: Record<ListFilter, number>;
}

function needsAttention(s: DevotionalSummary, todayKey: string): boolean {
  if (s.audio === 'failed' || s.audio === 'partial') return true;
  if (s.missing.length > 0) return true;
  return s.dayKey >= todayKey && s.audio === 'none';
}

export async function getDevotionalsPage(
  { q = '', filter = 'all', page = 1 }: { q?: string; filter?: ListFilter; page?: number },
  now = Date.now(),
): Promise<DevotionalsPage> {
  const todayKey = manilaDayKey(now);
  const search = q.trim();
  const where = search
    ? { OR: [{ title: { contains: search } }, { scripture: { contains: search } }] }
    : {};

  // Status needs the audio and translation rollups, so classify a light
  // projection of the matching rows and page through the ids.
  const [light, bible] = await Promise.all([
    prisma.devotional.findMany({
      where,
      select: summarySelect,
      orderBy: { createdTime: 'desc' },
    }),
    getBibleSettings(),
  ]);
  const all = light.map(r => toSummary(r, now, bible.translations));
  const scheduled = all.filter(s => s.state === 'scheduled');
  const attention = all.filter(s => needsAttention(s, todayKey));
  const chosen = filter === 'scheduled' ? scheduled : filter === 'attention' ? attention : all;

  // Scheduled reads best soonest-first; everything else newest-first.
  if (filter === 'scheduled') chosen.sort((a, b) => a.createdTime.localeCompare(b.createdTime));

  const pageCount = Math.max(1, Math.ceil(chosen.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), pageCount);
  return {
    rows: chosen.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    translations: bible.translations,
    total: chosen.length,
    page: safePage,
    pageCount,
    counts: { all: all.length, scheduled: scheduled.length, attention: attention.length },
  };
}

// ─── Editor ─────────────────────────────────────────────────────────────────

export interface EditableDevotional {
  id: string;
  title: string;
  scripture: string;
  content: string;
  prayer: string;
  reflectionQuestions: string[];
  createdTime: string;
  publishAt: string | null;
  permalinkUrl: string;
  updatedAt: string;
  translations: Record<string, string>;
}

export async function getEditableDevotional(id: string): Promise<EditableDevotional | null> {
  const d = await prisma.devotional.findUnique({ where: { id }, include: { scriptureVerses: true } });
  if (!d) return null;
  return {
    id: d.id,
    title: d.title,
    scripture: d.scripture,
    content: d.content,
    prayer: d.prayer,
    reflectionQuestions: asStringList(d.reflectionQuestions),
    createdTime: d.createdTime.toISOString(),
    publishAt: d.publishAt ? d.publishAt.toISOString() : null,
    permalinkUrl: d.permalinkUrl,
    updatedAt: d.updatedAt.toISOString(),
    translations: Object.fromEntries(d.scriptureVerses.map(v => [v.translation, v.verseText])),
  };
}

/** The first day from today on with no devotional, for "New devotional". */
export async function getNextOpenDay(now = Date.now()): Promise<string> {
  const todayKey = manilaDayKey(now);
  const rows = await prisma.devotional.findMany({
    where: { createdTime: { gte: manilaDayStart(todayKey), lt: manilaDayStart(addDays(todayKey, 60)) } },
    select: { createdTime: true },
  });
  const taken = new Set(rows.map(r => manilaDayKey(r.createdTime)));
  for (let i = 0; i < 60; i++) {
    const k = addDays(todayKey, i);
    if (!taken.has(k)) return k;
  }
  return addDays(todayKey, 1);
}

// ─── System ─────────────────────────────────────────────────────────────────

export interface SystemData {
  tokenCreatedAt: string | null;
  tokenDays: number | null;
  tokenExpiresAt: string | null;
  tokenNeverExpires: boolean;
  webhookHint: string | null;
  missingVersesCount: number;
  /** What the Bible text section needs to show. */
  bible: { translations: string[]; provider: string };
  logs: { id: string; status: string; triggeredAt: string; postsSynced: number; errorMessage: string | null }[];
  successCount: number;
}

export async function getSystemData(now = Date.now()): Promise<SystemData> {
  const [meta, logs, verseCounts, bible] = await Promise.all([
    getMeta(['FB_TOKEN_CREATED_AT', 'FB_TOKEN_EXPIRES_AT', 'DISCORD_WEBHOOK_URL']),
    prisma.cronLog.findMany({ orderBy: { triggeredAt: 'desc' }, take: 60 }),
    prisma.devotional.findMany({ select: { scriptureVerses: { select: { translation: true } } } }),
    getBibleSettings(),
  ]);
  const webhook = meta.DISCORD_WEBHOOK_URL || '';
  return {
    tokenCreatedAt: meta.FB_TOKEN_CREATED_AT ?? null,
    tokenDays: tokenDaysLeft(meta.FB_TOKEN_CREATED_AT, now, meta.FB_TOKEN_EXPIRES_AT),
    tokenExpiresAt: tokenExpiry(meta.FB_TOKEN_CREATED_AT, meta.FB_TOKEN_EXPIRES_AT)?.toISOString() ?? null,
    tokenNeverExpires: tokenNeverExpires(meta.FB_TOKEN_EXPIRES_AT),
    // Never send the webhook URL itself to the browser: it is a write credential.
    webhookHint: webhook ? webhook.slice(-4) : null,
    missingVersesCount: verseCounts.filter(v => missingTranslations(v.scriptureVerses.map(s => s.translation), bible.translations).length > 0).length,
    bible,
    logs: logs.map(l => ({
      id: l.id,
      status: l.status,
      triggeredAt: l.triggeredAt.toISOString(),
      postsSynced: l.postsSynced,
      errorMessage: l.errorMessage,
    })),
    successCount: logs.filter(l => l.status === 'SUCCESS').length,
  };
}

// ─── Audience ───────────────────────────────────────────────────────────────

export interface AudienceData {
  subscribers: number;
  campaigns: { id: string; title: string; body: string; recipients: number; delivered: number; clicked: number; createdAt: string }[];
  announcementActive: boolean;
  announcementText: string;
}

export async function getAudienceData(): Promise<AudienceData> {
  const [subscribers, campaigns, meta] = await Promise.all([
    prisma.pushSubscription.count(),
    prisma.pushCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    getMeta(['ANNOUNCEMENT_ACTIVE', 'ANNOUNCEMENT_TEXT']),
  ]);
  return {
    subscribers,
    campaigns: campaigns.map(c => ({ ...c, url: undefined, createdAt: c.createdAt.toISOString() })),
    announcementActive: meta.ANNOUNCEMENT_ACTIVE === 'true',
    announcementText: meta.ANNOUNCEMENT_TEXT || '',
  };
}
