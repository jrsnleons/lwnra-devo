import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * For the uptime monitor (cloudflare/uptime-monitor). Plain GET only proves the
 * app answers. `?db=1` also runs one tiny query; the monitor leaves that off
 * while the database is Neon, so the checks don't keep Neon awake.
 */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('db') !== '1') {
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5_000)),
    ]);
    return NextResponse.json({ ok: true, db: true }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ ok: false, db: false }, { status: 503, headers: NO_STORE });
  }
}
