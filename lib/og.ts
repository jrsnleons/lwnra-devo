// Share-image URLs. The image route (app/api/og) looks the devotional up by id,
// so links stay short and the picture always matches what's published. Bump
// OG_VERSION when the card design changes so Facebook and Messenger, which
// cache images by URL, fetch the new look.
export const OG_VERSION = '3';

/** The 1200×630 link-preview card: the site's, or one devotional's. */
export function ogImagePath(id?: string): string {
  const p = new URLSearchParams();
  if (id) p.set('id', id);
  p.set('v', OG_VERSION);
  return `/api/og?${p.toString()}`;
}

/** A 1080×1350 picture of a devotional or of a passage someone selected, for "Share as image". */
export function shareImagePath(opts: { id: string; title?: string; scripture?: string; quote?: string; reference?: string; section?: string }): string {
  const p = new URLSearchParams({ mode: opts.quote ? 'quote' : 'card', id: opts.id });
  // Used only if the lookup by id fails, so the picture never comes out blank.
  if (opts.title) p.set('title', opts.title);
  if (opts.scripture) p.set('scripture', opts.scripture);
  if (opts.quote) p.set('text', opts.quote);
  if (opts.reference) p.set('reference', opts.reference);
  if (opts.section) p.set('section', opts.section);
  p.set('v', OG_VERSION);
  return `/api/og?${p.toString()}`;
}
