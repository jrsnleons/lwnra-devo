/**
 * GET /api/admin/audio/logs
 *
 * Returns recent audio generation logs and the current month's credits tracking stats.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { creditsFor, ensureUsageColumns } from '@/lib/services/audioUsage';

export async function GET(req: NextRequest) {
  const limit = Number(req.nextUrl.searchParams.get('limit') || '50');

  try {
    await ensureUsageColumns();
    const logs = await prisma.audioGenerationLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    // Calculate current month's characters used
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyAggregation = await prisma.audioGenerationLog.aggregate({
      where: {
        createdAt: { gte: startOfMonth },
        status: 'SUCCESS',
      },
      _sum: {
        charactersUsed: true,
      },
    });

    const currentMonthChars = monthlyAggregation._sum.charactersUsed || 0;

    // Get real-time limit from ElevenLabs API, default to 10,000 (Free plan)
    let monthlyLimit = 10000;
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (apiKey) {
      try {
        const elRes = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
          headers: { 'xi-api-key': apiKey },
          next: { revalidate: 60 },
        });
        if (elRes.ok) {
          const elData = await elRes.json();
          if (elData.character_limit) {
            monthlyLimit = elData.character_limit;
          }
        }
      } catch (e) {
        console.error('Failed to fetch ElevenLabs subscription limit in logs:', e);
      }
    }

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        devotionalId: l.devotionalId,
        voiceId: l.voiceId,
        voiceName: l.voiceName,
        section: l.section,
        status: l.status,
        charactersUsed: l.charactersUsed,
        modelId: l.modelId,
        apiKeyLabel: l.apiKeyLabel,
        credits: creditsFor(l.modelId, l.charactersUsed),
        durationSeconds: l.durationSeconds,
        errorMessage: l.errorMessage,
        createdAt: l.createdAt.toISOString(),
      })),
      stats: {
        currentMonthChars,
        monthlyLimit,
        usagePct: Math.min((currentMonthChars / monthlyLimit) * 100, 100),
      },
    });
  } catch (err) {
    console.error('Audio logs fetch error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
