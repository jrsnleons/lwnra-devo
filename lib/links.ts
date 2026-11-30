/** The shareable page of one devotional. Old `/?id=` links redirect here (next.config.ts). */
export const devotionalPath = (id: string) => `/d/${encodeURIComponent(id)}`;

/** An admin's view of a devotional, including scheduled ones that aren't live yet. */
export const previewPath = (id: string) => `/preview/${encodeURIComponent(id)}`;
