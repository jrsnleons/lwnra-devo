/**
 * GET /api/admin/cloudflare/worker-usage
 *
 * Returns today's Cloudflare Workers request usage for the audio worker so the
 * admin dashboard can show whether the free-tier daily limit (100k req/day) is
 * still comfortable.
 *
 * Requires CLOUDFLARE_API_TOKEN (Account Analytics → Read). If it's not set,
 * the service returns { configured: false } and this route still responds 200
 * so the UI can render a graceful "not set up yet" state.
 */

import { NextResponse } from 'next/server';
import { getWorkerUsage } from '@/lib/services/cloudflareAnalytics';

export const revalidate = 0;

export async function GET() {
  try {
    const usage = await getWorkerUsage();
    return NextResponse.json(usage);
  } catch (err) {
    console.error('Worker usage fetch error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
