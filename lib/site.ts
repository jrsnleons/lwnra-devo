// The site's public address, from NEXT_PUBLIC_SITE_URL. Production sets it with a
// trailing slash, and gluing "/?id=…" onto that gave "https://…com//?id=…" in
// og:url, the canonical link and the sitemap. Facebook sends readers to og:url,
// so every path here is built from the trimmed origin.
const FALLBACK = 'https://devo.livingwordnra.com';

export function siteOrigin(raw: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string {
  const value = (raw || '').trim();
  if (!value) return FALLBACK;
  try {
    return new URL(value.includes('://') ? value : `https://${value}`).origin;
  } catch {
    return FALLBACK;
  }
}

export const SITE_URL = siteOrigin();

/** The public link to one devotional, e.g. https://devo.livingwordnra.com/?id=123 */
export function devotionalUrl(id: string, origin: string = SITE_URL): string {
  return `${origin}/?id=${encodeURIComponent(id)}`;
}
