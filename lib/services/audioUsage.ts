import { prisma } from '../db';
import { addDays, manilaDayKey } from '../format/manila';

/**
 * ElevenLabs bills text-to-speech in credits, one per character on most models
 * and half a credit on Flash and Turbo. The audio log records characters, the
 * model and a masked tag of the API key, and this turns those into totals.
 * ElevenLabs' own invoice is the source of truth; credits here are an estimate.
 */

/** Label for runs logged before the key was recorded. */
export const UNKNOWN_KEY = 'Before tracking';

const HALF_PRICE_MODELS = new Set(['eleven_flash_v2_5', 'eleven_turbo_v2_5']);

export function creditsPerChar(modelId: string | null | undefined): number {
  return modelId && HALF_PRICE_MODELS.has(modelId) ? 0.5 : 1;
}

export function creditsFor(modelId: string | null | undefined, characters: number): number {
  return characters * creditsPerChar(modelId);
}

/** "…a1b2": enough to tell keys apart in the admin, nothing that can be used as a key. */
export function apiKeyLabel(key: string | undefined = process.env.ELEVENLABS_API_KEY): string | null {
  const k = key?.trim();
  return k ? `…${k.slice(-4)}` : null;
}

let ensured: Promise<void> | null = null;

/**
 * Adds the usage columns when the database doesn't have them yet, so a deploy
 * works before anyone runs `prisma db push`. Idempotent, and runs once per
 * server instance; call it before touching AudioGenerationLog.
 */
export function ensureUsageColumns(): Promise<void> {
  ensured ??= prisma
    .$executeRaw`ALTER TABLE "AudioGenerationLog" ADD COLUMN IF NOT EXISTS "modelId" TEXT, ADD COLUMN IF NOT EXISTS "apiKeyLabel" TEXT`
    .then(() => undefined)
    .catch(err => {
      ensured = null;
      throw err;
    });
  return ensured;
}

export interface UsageRow {
  createdAt: Date | string;
  status: string;
  charactersUsed: number;
  modelId: string | null;
  apiKeyLabel: string | null;
}

export interface UsageTotals {
  runs: number;
  failedRuns: number;
  characters: number;
  credits: number;
}

export interface UsageGroup extends UsageTotals {
  label: string;
  lastUsed: string;
}

export interface UsageSummary extends UsageTotals {
  byKey: UsageGroup[];
  byModel: UsageGroup[];
  /** Every Manila day in the range, oldest first, quiet days included. */
  byDay: { day: string; characters: number; credits: number }[];
}

const emptyTotals = (): UsageTotals => ({ runs: 0, failedRuns: 0, characters: 0, credits: 0 });

function add(t: UsageTotals, row: UsageRow) {
  t.runs += 1;
  if (row.status !== 'SUCCESS') t.failedRuns += 1;
  t.characters += row.charactersUsed;
  t.credits += creditsFor(row.modelId, row.charactersUsed);
}

function group(rows: UsageRow[], labelOf: (r: UsageRow) => string): UsageGroup[] {
  const map = new Map<string, UsageGroup>();
  for (const r of rows) {
    const label = labelOf(r);
    const g = map.get(label) ?? { label, lastUsed: '', ...emptyTotals() };
    add(g, r);
    const at = new Date(r.createdAt).toISOString();
    if (at > g.lastUsed) g.lastUsed = at;
    map.set(label, g);
  }
  return [...map.values()].sort((a, b) => b.credits - a.credits);
}

/** Totals for the last `days` Manila days (today included). Rows outside that window are ignored. */
export function summarizeUsage(rows: UsageRow[], days: number, now = new Date()): UsageSummary {
  const today = manilaDayKey(now);
  const first = addDays(today, 1 - days);
  const inRange = rows.filter(r => manilaDayKey(r.createdAt) >= first);

  const totals = emptyTotals();
  const perDay = new Map<string, { characters: number; credits: number }>();
  for (const r of inRange) {
    add(totals, r);
    const day = manilaDayKey(r.createdAt);
    const d = perDay.get(day) ?? { characters: 0, credits: 0 };
    d.characters += r.charactersUsed;
    d.credits += creditsFor(r.modelId, r.charactersUsed);
    perDay.set(day, d);
  }

  return {
    ...totals,
    byKey: group(inRange, r => r.apiKeyLabel ?? UNKNOWN_KEY),
    byModel: group(inRange, r => r.modelId ?? 'Unknown model'),
    byDay: Array.from({ length: days }, (_, i) => {
      const day = addDays(first, i);
      return { day, ...(perDay.get(day) ?? { characters: 0, credits: 0 }) };
    }),
  };
}
