import { describe, expect, it } from 'vitest';
import { apiKeyLabel, creditsFor, summarizeUsage, UNKNOWN_KEY, type UsageRow } from './audioUsage';

const row = (over: Partial<UsageRow>): UsageRow => ({
  createdAt: '2026-10-20T02:00:00Z',
  status: 'SUCCESS',
  charactersUsed: 1000,
  modelId: 'eleven_multilingual_v2',
  apiKeyLabel: '…a1b2',
  ...over,
});

describe('creditsFor', () => {
  it('charges half a credit per character on Flash and Turbo', () => {
    expect(creditsFor('eleven_flash_v2_5', 1000)).toBe(500);
    expect(creditsFor('eleven_turbo_v2_5', 1000)).toBe(500);
  });

  it('charges a credit per character otherwise, including for unknown models', () => {
    expect(creditsFor('eleven_v4', 1000)).toBe(1000);
    expect(creditsFor(null, 1000)).toBe(1000);
  });
});

describe('apiKeyLabel', () => {
  it('keeps only the last four characters', () => {
    expect(apiKeyLabel('sk_secret_value_1234')).toBe('…1234');
  });

  it('is null without a key', () => {
    expect(apiKeyLabel('')).toBeNull();
    expect(apiKeyLabel('  ')).toBeNull();
  });
});

describe('summarizeUsage', () => {
  const now = new Date('2026-10-21T03:00:00Z');

  it('totals characters and credits, counting failed runs separately', () => {
    const s = summarizeUsage(
      [row({}), row({ modelId: 'eleven_flash_v2_5' }), row({ status: 'FAILED', charactersUsed: 200 })],
      7,
      now
    );
    expect(s).toMatchObject({ runs: 3, failedRuns: 1, characters: 2200, credits: 1000 + 500 + 200 });
  });

  it('splits by key and model, biggest spender first, with old rows under their own label', () => {
    const s = summarizeUsage(
      [
        row({ apiKeyLabel: '…a1b2', charactersUsed: 500 }),
        row({ apiKeyLabel: '…c3d4', charactersUsed: 900 }),
        row({ apiKeyLabel: null, modelId: null, charactersUsed: 100 }),
      ],
      7,
      now
    );
    expect(s.byKey.map(g => [g.label, g.credits])).toEqual([['…c3d4', 900], ['…a1b2', 500], [UNKNOWN_KEY, 100]]);
    expect(s.byModel.map(g => g.label)).toEqual(['eleven_multilingual_v2', 'Unknown model']);
  });

  it('fills quiet days and uses the Manila day, not the UTC day', () => {
    // 17:00 UTC on the 19th is 01:00 on the 20th in Manila.
    const s = summarizeUsage([row({ createdAt: '2026-10-19T17:00:00Z' })], 3, now);
    expect(s.byDay.map(d => d.day)).toEqual(['2026-10-19', '2026-10-20', '2026-10-21']);
    expect(s.byDay.map(d => d.characters)).toEqual([0, 1000, 0]);
  });

  it('ignores runs older than the range', () => {
    const s = summarizeUsage([row({ createdAt: '2026-09-01T00:00:00Z' })], 7, now);
    expect(s.runs).toBe(0);
    expect(s.byKey).toEqual([]);
  });
});
