// Plain-language status rules for the admin. Pure: the clock is always passed
// in, so every rule here is deterministic and testable.

import { DEFAULT_TRANSLATIONS } from '../translations';

/**
 * Fallback lifetime for tokens saved before the real expiry was recorded
 * (FB_TOKEN_EXPIRES_AT). Facebook long-lived user tokens last 60 days.
 */
export const FB_TOKEN_LIFETIME_DAYS = 60;
/** FB_TOKEN_EXPIRES_AT value for a Page token that never expires. */
export const FB_TOKEN_NEVER = 'never';
/** Start warning this many days before the token expires. */
export const FB_TOKEN_WARN_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export type PublishState = 'published' | 'scheduled';

/** A devotional is live once it has no publishAt, or publishAt has passed. */
export function publishState(publishAt: Date | string | null | undefined, now: number): PublishState {
  if (!publishAt) return 'published';
  return new Date(publishAt).getTime() > now ? 'scheduled' : 'published';
}

export type AudioState = 'ready' | 'partial' | 'failed' | 'generating' | 'none';

export function audioState(audioStatus: string | null | undefined): AudioState {
  switch (audioStatus) {
    case 'READY': return 'ready';
    case 'PARTIAL': return 'partial';
    case 'FAILED': return 'failed';
    case 'GENERATING': return 'generating';
    default: return 'none';
  }
}

/** Translations the site offers (the defaults unless the admin changed them) that have no stored text. */
export function missingTranslations(present: string[], expected: readonly string[] = DEFAULT_TRANSLATIONS): string[] {
  const have = new Set(present.map(t => t.toUpperCase()));
  return expected.filter(t => !have.has(t));
}

/** True when Facebook said the saved token never expires. */
export function tokenNeverExpires(tokenExpiresAt: string | null | undefined): boolean {
  return tokenExpiresAt === FB_TOKEN_NEVER;
}

/**
 * When the saved Facebook token expires: the date Facebook reported when it
 * was saved, else 60 days after the save date for older tokens. Null when it
 * never expires or comes from the environment.
 */
export function tokenExpiry(
  tokenCreatedAt: string | null | undefined,
  tokenExpiresAt?: string | null,
): Date | null {
  if (tokenNeverExpires(tokenExpiresAt)) return null;
  if (tokenExpiresAt) {
    const reported = new Date(tokenExpiresAt);
    if (!Number.isNaN(reported.getTime())) return reported;
  }
  if (!tokenCreatedAt) return null;
  const created = new Date(tokenCreatedAt).getTime();
  if (Number.isNaN(created)) return null;
  return new Date(created + FB_TOKEN_LIFETIME_DAYS * DAY_MS);
}

/**
 * Days left on the Facebook token. Null when it never expires or comes from
 * the environment (check tokenNeverExpires to tell them apart). Zero or
 * negative means expired.
 */
export function tokenDaysLeft(
  tokenCreatedAt: string | null | undefined,
  now: number,
  tokenExpiresAt?: string | null,
): number | null {
  const expiry = tokenExpiry(tokenCreatedAt, tokenExpiresAt);
  return expiry ? Math.ceil((expiry.getTime() - now) / DAY_MS) : null;
}

/** "6:12" for 372 seconds; "1:02:05" past an hour. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/**
 * A sentence an editor can act on, for a failed nightly sync. The raw error is
 * still shown underneath for whoever debugs it.
 */
export function explainSyncError(message: string | null | undefined): string {
  const msg = (message || '').toLowerCase();
  if (msg.includes('access token') || msg.includes('oauthexception') || msg.includes('session has expired')) {
    return 'Facebook refused the access token, so no posts were read. Renew access, then run the sync again.';
  }
  if (msg.includes('rate limit') || msg.includes('429') || msg.includes('too many')) {
    return 'Facebook asked us to slow down. The next nightly run usually succeeds on its own.';
  }
  if (msg.includes('parse') || msg.includes('could not find') || msg.includes('regex')) {
    return 'A post was read but its format was not recognised. Paste it into the parser test to see which part failed.';
  }
  if (msg.includes('fetch failed') || msg.includes('econn') || msg.includes('timeout') || msg.includes('network')) {
    return 'The server could not reach Facebook. This is usually temporary; run the sync again.';
  }
  return 'The sync stopped with an error. The technical details below say where.';
}
