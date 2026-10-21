/**
 * GET /api/admin/audio/usage?days=30
 *
 * ElevenLabs usage over the last 7, 30 or 90 days: overall, per API key, per
 * model and per day, from the audio generation log.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { addDays, manilaDayStart, manilaToday } from '@/lib/format/manila';
import { apiKeyLabel, ensureUsageColumns, summarizeUsage } from '@/lib/services/audioUsage';

const RANGES = [7, 30, 90];

export async function GET(req: NextRequest) {
  const asked = Number(req.nextUrl.searchParams.get('days'));
  const days = RANGES.includes(asked) ? asked : 30;

  try {
    await ensureUsageColumns();
    const since = manilaDayStart(addDays(manilaToday(), 1 - days));
    const rows = await prisma.audioGenerationLog.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true, status: true, charactersUsed: true, modelId: true, apiKeyLabel: true },
    });

    return NextResponse.json({ days, currentKey: apiKeyLabel(), ...summarizeUsage(rows, days) });
  } catch (err) {
    console.error('Audio usage fetch error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
