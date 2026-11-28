import { parseTranslationList } from '../translations';
import { describe, expect, it } from 'vitest';
import {
  audioState,
  explainSyncError,
  formatDuration,
  missingTranslations,
  publishState,
  tokenDaysLeft,
  tokenExpiry,
  tokenNeverExpires,
} from './status';

const NOW = Date.parse('2026-10-20T00:00:00Z');

describe('publishState', () => {
  it('treats no publishAt or a past one as published', () => {
    expect(publishState(null, NOW)).toBe('published');
    expect(publishState('2026-10-19T20:00:00Z', NOW)).toBe('published');
  });

  it('treats a future publishAt as scheduled', () => {
    expect(publishState('2026-10-20T20:00:00Z', NOW)).toBe('scheduled');
  });
});

describe('audioState', () => {
  it('maps stored statuses and treats unknown as none', () => {
    expect(audioState('READY')).toBe('ready');
    expect(audioState('PARTIAL')).toBe('partial');
    expect(audioState(null)).toBe('none');
    expect(audioState('SOMETHING')).toBe('none');
  });
});

describe('missingTranslations', () => {
  it('lists the translations that have no text', () => {
    expect(missingTranslations(['ESV', 'niv'])).toEqual(['NLT']);
    expect(missingTranslations([])).toEqual(['ESV', 'NIV', 'NLT']);
    expect(missingTranslations(['esv', 'KJV'], ['ESV', 'KJV', 'NKJV'])).toEqual(['NKJV']);
  });
});

describe('ESV safety net', () => {
  it('keeps ESV, first, in any saved list', () => {
    expect(parseTranslationList('["NIV","KJV"]')).toEqual(['ESV', 'NIV', 'KJV']);
    expect(parseTranslationList('["KJV","esv"]')).toEqual(['ESV', 'KJV']);
    expect(parseTranslationList('not json')).toEqual(['ESV', 'NIV', 'NLT']);
    expect(parseTranslationList('[]')).toEqual(['ESV']);
  });
});

describe('tokenDaysLeft', () => {
  it('counts down from the 60-day lifetime', () => {
    const created = new Date(NOW - 53 * 86_400_000).toISOString();
    expect(tokenDaysLeft(created, NOW)).toBe(7);
  });

  it('is null when there is no saved token date', () => {
    expect(tokenDaysLeft(null, NOW)).toBeNull();
    expect(tokenDaysLeft('not a date', NOW)).toBeNull();
  });

  it('goes to zero or below once expired', () => {
    const created = new Date(NOW - 61 * 86_400_000).toISOString();
    expect(tokenDaysLeft(created, NOW)).toBeLessThanOrEqual(0);
  });

  it('is null for a token Facebook said never expires', () => {
    const created = new Date(NOW - 300 * 86_400_000).toISOString();
    expect(tokenDaysLeft(created, NOW, 'never')).toBeNull();
    expect(tokenNeverExpires('never')).toBe(true);
    expect(tokenNeverExpires(undefined)).toBe(false);
    expect(tokenExpiry(created, 'never')).toBeNull();
  });

  it('uses the expiry Facebook reported over the 60-day fallback', () => {
    const created = new Date(NOW - 5 * 86_400_000).toISOString();
    const reported = new Date(NOW + 2 * 86_400_000).toISOString();
    expect(tokenDaysLeft(created, NOW, reported)).toBe(2);
    expect(tokenExpiry(created, reported)?.toISOString()).toBe(reported);
  });
});

describe('formatDuration', () => {
  it('formats minutes and hours', () => {
    expect(formatDuration(372)).toBe('6:12');
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
});

describe('explainSyncError', () => {
  it('explains an expired Facebook token in plain words', () => {
    expect(explainSyncError('Error validating access token: Session has expired (OAuthException code 190)'))
      .toMatch(/Renew access/);
  });

  it('falls back to a generic explanation', () => {
    expect(explainSyncError('weird')).toMatch(/technical details/);
    expect(explainSyncError(null)).toMatch(/technical details/);
  });
});
