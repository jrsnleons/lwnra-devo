/**
 * devotional-audio — Cloudflare Worker
 *
 * Serves LWNRA devotional MP3s straight from an R2 binding, bypassing the
 * throttled public *.r2.dev endpoint (which returns 429s under real traffic).
 *
 * URL shape:  https://devotional-audio.<subdomain>.workers.dev/audio/<devotionalId>/<SECTION>.mp3
 * The object key is the pathname with the leading slash stripped, i.e. it
 * matches the exact key layout used by lib/services/r2Storage.ts:
 *   audio/{devotionalId}/{section}.mp3
 */

export interface Env {
  BUCKET: R2Bucket;
  /** Comma-separated hostnames allowed to embed the audio (hotlink guard). */
  ALLOWED_HOSTS: string;
}

/** Parse ALLOWED_HOSTS into a lowercased Set of "host" or "host:port" values. */
function allowedHostSet(env: Env): Set<string> {
  return new Set(
    (env.ALLOWED_HOSTS || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
}

/** Extract the host (incl. port) from a URL string, or null if unparseable. */
function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Hotlink guard. Media requests from an <audio> element send a Referer (the
 * page URL) but typically NO Origin header, so a matching Referer is treated
 * as sufficient. A matching Origin also passes. If neither header names an
 * allowed host, the request is rejected.
 */
function isAllowed(request: Request, env: Env): boolean {
  const allowed = allowedHostSet(env);
  if (allowed.size === 0) return true; // misconfigured → fail open, don't brick playback

  const originHost = hostOf(request.headers.get('Origin'));
  const refererHost = hostOf(request.headers.get('Referer'));

  if (originHost && allowed.has(originHost)) return true;
  if (refererHost && allowed.has(refererHost)) return true;
  return false;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // 1. Method guard — this Worker is read-only.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' },
      });
    }

    // 2. Hotlink guard.
    if (!isAllowed(request, env)) {
      return new Response('Forbidden', { status: 403 });
    }

    // 3. Derive the object key from the pathname (strip leading slash, decode).
    const url = new URL(request.url);
    const key = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!key) {
      return new Response('Not Found', { status: 404 });
    }

    // 4. Forward Range + conditional headers so seeking and revalidation work.
    //    R2 reads `range` and `onlyIf` from a Headers object directly.
    const object = await env.BUCKET.get(key, {
      range: request.headers,
      onlyIf: request.headers,
    });

    // 5. Missing object → 404.
    if (object === null) {
      return new Response('Not Found', { status: 404 });
    }

    // 6. Build response headers from R2 metadata.
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes');
    // Immutable: the app cache-busts by appending ?v=<updatedAt> to the URL,
    // so a given URL's bytes never change.
    headers.set('cache-control', 'public, max-age=31536000, immutable');
    // Allow cross-origin range playback from any embedder that passed the guard.
    headers.set('access-control-allow-origin', '*');
    headers.set('access-control-allow-methods', 'GET, HEAD, OPTIONS');
    headers.set('access-control-allow-headers', 'range, if-none-match, if-modified-since');
    headers.set('access-control-expose-headers', 'content-length, content-range, accept-ranges, etag');

    // 7. Conditional request matched (If-None-Match etc.) → body is null → 304.
    //    R2 returns an object WITHOUT a `body` when onlyIf short-circuits.
    const hasBody = 'body' in object && (object as R2ObjectBody).body !== null;
    if (!hasBody) {
      return new Response(null, { status: 304, headers });
    }

    const body = (object as R2ObjectBody).body;

    // 8. Range request → 206 Partial Content with Content-Range.
    //    Gate on the client actually sending a Range header: R2 populates
    //    object.range even for full GETs, and a 206 without a real range
    //    request (and without Content-Range) is malformed.
    //    R2Range is one of { offset?, length? } or { suffix }.
    if (request.headers.has('range') && object.range) {
      let offset: number;
      let length: number;
      if ('suffix' in object.range) {
        length = object.range.suffix;
        offset = object.size - length;
      } else {
        offset = object.range.offset ?? 0;
        length = object.range.length ?? object.size - offset;
      }
      const end = offset + length - 1;
      headers.set('content-range', `bytes ${offset}-${end}/${object.size}`);
      headers.set('content-length', String(length));
      return new Response(request.method === 'HEAD' ? null : body, {
        status: 206,
        headers,
      });
    }

    // 9. Full 200 response.
    headers.set('content-length', String(object.size));
    return new Response(request.method === 'HEAD' ? null : body, {
      status: 200,
      headers,
    });
  },
};
