/**
 * GET /api/admin/storage/object?key=audio/x/INTRO.mp3[&download=1]
 *
 * Streams one stored file to a signed-in admin for preview or download. Range
 * requests pass through so the audio preview can seek.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getObject } from '@/lib/services/r2Storage';
import { baseName, contentTypeFor, validateFileKey } from '@/lib/services/r2Keys';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const key = req.nextUrl.searchParams.get('key');
  const invalid = validateFileKey(key);
  if (invalid || !key) return NextResponse.json({ error: invalid ?? 'A file path is required.' }, { status: 400 });

  try {
    const range = req.headers.get('range');
    const obj = await getObject(key, range);
    if (!obj.Body) return NextResponse.json({ error: 'File not found' }, { status: 404 });

    const download = req.nextUrl.searchParams.get('download') === '1';
    const headers = new Headers({
      'Content-Type': contentTypeFor(key),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; media-src 'self'",
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${baseName(key).replace(/"/g, '')}"`,
    });
    if (obj.ContentLength !== undefined) headers.set('Content-Length', String(obj.ContentLength));
    if (obj.ContentRange) headers.set('Content-Range', obj.ContentRange);

    return new Response(obj.Body.transformToWebStream(), { status: obj.ContentRange ? 206 : 200, headers });
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === 'NoSuchKey' || name === 'NotFound') return NextResponse.json({ error: 'File not found' }, { status: 404 });
    console.error('Storage read error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
