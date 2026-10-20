import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifyAdminToken } from '@/lib/auth';
import { bumpStat, isStatKind } from '@/lib/services/siteStats';

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

/** Body: { kind: 'read' | 'listen' }. Sent by the reader once per device per day. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!isStatKind(body?.kind)) return new NextResponse(null, { status: 400 });

  // Only count real readers on this site: not crawlers, not other sites, not the admin.
  const origin = request.headers.get('origin');
  const sameSite = !origin || origin === request.nextUrl.origin;
  const isBot = BOT.test(request.headers.get('user-agent') ?? '');
  const isAdmin = await verifyAdminToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (sameSite && !isBot && !isAdmin) {
    try {
      await bumpStat(body.kind);
    } catch (err) {
      console.error('stats', err);
    }
  }
  return new NextResponse(null, { status: 204 });
}
