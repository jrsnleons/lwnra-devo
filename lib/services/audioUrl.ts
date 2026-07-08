/**
 * Audio URL normalization
 *
 * Existing DevotionalAudio rows have public r2.dev URLs baked into `audioUrl`
 * at upload time. The r2.dev endpoint is dev-only and rate-limits (429s) under
 * production traffic, so we serve audio through a Cloudflare Worker with a
 * direct R2 binding instead.
 *
 * Rather than migrate the stored data, we rewrite the URL on READ: keep the
 * object path (which matches the R2 key exactly) and swap the host to the
 * Worker. This is idempotent — a URL that already points at the Worker is
 * rebuilt to the same value.
 *
 * Set AUDIO_WORKER_URL to the Worker origin (e.g.
 * "https://devotional-audio.<subdomain>.workers.dev"). If it is unset, stored
 * URLs are returned unchanged so audio keeps working (degraded to r2.dev).
 */

const WORKER_BASE = (process.env.AUDIO_WORKER_URL || '').replace(/\/+$/, '');

/**
 * Rewrite a stored R2 audio URL to serve through the audio Worker.
 *
 * @param storedUrl The `audioUrl` value from the database.
 * @param version   Optional cache-buster (e.g. the row's `updatedAt`). Appended
 *                   as `?v=` so the Worker's immutable cache-control never
 *                   serves stale bytes after a regeneration reuses the key.
 */
export function toWorkerAudioUrl(
  storedUrl: string,
  version?: string | number | Date | null
): string {
  if (!storedUrl || !WORKER_BASE) return storedUrl;

  let path: string;
  try {
    path = new URL(storedUrl).pathname; // e.g. "/audio/{devotionalId}/{SECTION}.mp3"
  } catch {
    return storedUrl; // not an absolute URL — leave untouched
  }

  const base = `${WORKER_BASE}${path}`;
  if (version == null) return base;

  const v = version instanceof Date ? version.getTime() : version;
  return `${base}?v=${encodeURIComponent(String(v))}`;
}
