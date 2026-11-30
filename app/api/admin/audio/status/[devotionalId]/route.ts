/**
 * GET /api/admin/audio/status/[devotionalId]
 *
 * Returns the generation status and section details for a devotional's audio.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { buildAudioSections } from '@/lib/services/audioScriptBuilder';
import { withStringLists } from '@/lib/stringList';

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
        scripture: true,
        verses: true,
        reflectionQuestions: true,
        content: true,
        prayer: true,
        scriptOverrides: true,
        audioSections: {
          orderBy: { sectionIndex: 'asc' },
          select: {
            section: true,
            sectionIndex: true,
            status: true,
            audioDuration: true,
            audioUrl: true,
            voiceId: true,
            modelId: true,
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

    // A section is stale when the script it was generated from no longer
    // matches what the devotional's current text would produce.
    const current = new Map(
      buildAudioSections(withStringLists(devotional), devotional.scriptOverrides as Record<string, string> | null)
        .map((s) => [s.section, s.scriptText])
    );

    // Calculate character counts from scriptText
    const sections = devotional.audioSections.map((s) => ({
      ...s,
      characters: s.scriptText?.length ?? 0,
      isStale: s.status === 'READY' && current.has(s.section as never) && current.get(s.section as never) !== s.scriptText,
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
