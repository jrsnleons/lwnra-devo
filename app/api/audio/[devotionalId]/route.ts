/**
 * GET /api/audio/[devotionalId]
 *
 * Public endpoint — returns audio metadata + sentence timestamps for the player.
 * Audio files are served directly from R2's public URL (not proxied).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { toWorkerAudioUrl } from '@/lib/services/audioUrl';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ devotionalId: string }> }
) {
  const { devotionalId } = await params;

  try {
    const sections = await prisma.devotionalAudio.findMany({
      where: {
        devotionalId,
        status: 'READY',
      },
      orderBy: { sectionIndex: 'asc' },
      select: {
        section: true,
        sectionIndex: true,
        audioUrl: true,
        audioDuration: true,
        sentences: true,
        voiceId: true,
        updatedAt: true,
      },
    });

    if (sections.length === 0) {
      return NextResponse.json(
        { error: 'No audio available for this devotional' },
        { status: 404 }
      );
    }

    // Get voice name for display
    const voiceId = sections[0].voiceId;
    const voice = await prisma.voicePool.findUnique({
      where: { voiceId },
      select: { name: true },
    }).catch(() => null);

    const totalDuration = sections.reduce((sum, s) => sum + s.audioDuration, 0);

    return NextResponse.json({
      devotionalId,
      voiceName: voice?.name || 'Unknown',
      totalDuration,
      sections: sections.map((s) => ({
        section: s.section,
        sectionIndex: s.sectionIndex,
        // Rewrite the stored r2.dev URL to serve through the audio Worker
        // (bypasses r2.dev rate limits). Cache-busted by updatedAt.
        audioUrl: toWorkerAudioUrl(s.audioUrl, s.updatedAt),
        duration: s.audioDuration,
        sentences: s.sentences,
      })),
    });
  } catch (err) {
    console.error('Audio metadata error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
