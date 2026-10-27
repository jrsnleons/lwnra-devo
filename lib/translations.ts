// Shared (server and browser) rules for which Bible translations the site
// offers and which service supplies them. The admin's choices live in
// SystemMeta; see lib/services/translationSettings.ts.

export const DEFAULT_TRANSLATIONS: string[] = ['ESV', 'NIV', 'NLT'];

/**
 * The translation that can never be removed. The audio narration reads it and
 * the reader falls back to it, so the site breaks without it.
 */
export const REQUIRED_TRANSLATION = 'ESV';

/** The list with the required translation guaranteed, and always first. */
export function withRequired(codes: string[]): string[] {
  return [REQUIRED_TRANSLATION, ...codes.filter(c => c !== REQUIRED_TRANSLATION)];
}

export const PROVIDERS = [
  {
    id: 'bolls',
    name: 'Bolls.life',
    note: 'Free, no key. Has the licensed versions (ESV, NIV, NLT, NKJV) as well as public-domain ones.',
  },
  {
    id: 'getbible',
    name: 'getBible',
    note: 'Free, no key. Public-domain versions only (KJV, ASV, WEB, YLT…), so ESV, NIV and NLT are not available here.',
  },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]['id'];
export const DEFAULT_PROVIDER: ProviderId = 'bolls';

export function isProviderId(value: unknown): value is ProviderId {
  return PROVIDERS.some(p => p.id === value);
}

/** "niv" or " NIV " becomes "NIV"; anything that isn't a plausible code becomes null. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{2,12}$/.test(code) ? code : null;
}

/** Reads the saved list, falling back to the defaults when it is missing or empty. */
export function parseTranslationList(raw: string | null | undefined): string[] {
  if (!raw) return [...DEFAULT_TRANSLATIONS];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_TRANSLATIONS];
    const codes = parsed.map(normalizeCode).filter((c): c is string => c !== null);
    return withRequired(Array.from(new Set(codes)));
  } catch {
    return [...DEFAULT_TRANSLATIONS];
  }
}
