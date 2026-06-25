import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Public endpoint hit by the service worker to report push delivery / clicks.
// It only increments aggregate counters on an existing campaign — no PII, no
// arbitrary writes — so it is intentionally unauthenticated.
export async function POST(request: NextRequest) {
  try {
    const { campaignId, event } = await request.json();

    if (!campaignId || typeof campaignId !== 'string') {
      return NextResponse.json({ error: 'Missing campaignId' }, { status: 400 });
    }
    if (event !== 'delivered' && event !== 'clicked') {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    await prisma.pushCampaign.update({
      where: { id: campaignId },
      data: event === 'delivered' ? { delivered: { increment: 1 } } : { clicked: { increment: 1 } },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    // A stale/unknown campaignId (e.g. pruned) shouldn't surface as an error to the SW.
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
