/**
 * GET /api/admin/audio/status/[devotionalId]
 *
 * Returns the generation status and section details for a devotional's audio.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ devotionalId: string }> }
) {
  const { devotionalId } = await params;

  try {
    const devotional = await prisma.devotional.findUnique({
      where: { id: devotionalId },
      select: {
        id: true,
        title: true,
        audioStatus: true,
        audioVoiceId: true,
        audioSections: {
          orderBy: { sectionIndex: 'asc' },
          select: {
            section: true,
            sectionIndex: true,
            status: true,
            audioDuration: true,
            audioUrl: true,
            voiceId: true,
            errorMessage: true,
            generatedAt: true,
            scriptText: true,
          },
        },
      },
    });

    if (!devotional) {
      return NextResponse.json(
        { error: 'Devotional not found' },
        { status: 404 }
      );
    }

    // Calculate character counts from scriptText
    const sections = devotional.audioSections.map((s) => ({
      ...s,
      characters: s.scriptText?.length ?? 0,
      scriptText: undefined, // Don't leak full scripts in status endpoint
    }));

    return NextResponse.json({
      devotionalId: devotional.id,
      title: devotional.title,
      audioStatus: devotional.audioStatus,
      voiceId: devotional.audioVoiceId,
      sections,
    });
  } catch (err) {
    console.error('Audio status error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
