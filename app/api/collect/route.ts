import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifyAdminToken } from '@/lib/auth';
import { countryFrom, isBot, record, toRows } from '@/lib/analytics/server';

const MAX_BODY_BYTES = 16 * 1024;

/**
 * First-party analytics intake. Body: { events: ClientEvent[] } from
 * lib/analytics/client.ts. Always answers 204 so a tracking problem never shows
 * up for readers; bad events are dropped.
 */
export async function POST(request: NextRequest) {
  const done = new NextResponse(null, { status: 204 });

  // Only this site's pages, real browsers, and not the admin reading their own site.
  const origin = request.headers.get('origin');
  if (origin && origin !== request.nextUrl.origin) return done;
  const ua = request.headers.get('user-agent') ?? '';
  if (isBot(ua)) return done;
  if (await verifyAdminToken(request.cookies.get(SESSION_COOKIE)?.value)) return done;

  const text = await request.text().catch(() => '');
  if (!text || text.length > MAX_BODY_BYTES) return done;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return done;
  }

  record(toRows(body, { ua, country: countryFrom(request.headers) }));
  return done;
}
