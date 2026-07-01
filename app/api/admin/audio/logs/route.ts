/**
 * GET /api/admin/audio/logs
 *
 * Returns recent audio generation logs and the current month's credits tracking stats.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const limit = Number(req.nextUrl.searchParams.get('limit') || '50');

  try {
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

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        devotionalId: l.devotionalId,
        voiceId: l.voiceId,
        voiceName: l.voiceName,
        section: l.section,
        status: l.status,
        charactersUsed: l.charactersUsed,
        durationSeconds: l.durationSeconds,
        errorMessage: l.errorMessage,
        createdAt: l.createdAt.toISOString(),
      })),
      stats: {
        currentMonthChars,
        monthlyLimit: 100000, // ElevenLabs Creator Tier base limit
        usagePct: Math.min((currentMonthChars / 100000) * 100, 100),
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
