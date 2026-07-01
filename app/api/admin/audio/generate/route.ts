/**
 * POST /api/admin/audio/generate
 *
 * Triggers audio generation for a devotional. Uses after() for instant response
 * while generation runs in the background.
 */

import { NextRequest, NextResponse } from 'next/server';
import { after } from 'next/server';
import { generateDevotionalAudio } from '@/lib/services/audioGenerator';
import type { SectionName } from '@/lib/services/audioScriptBuilder';

export const maxDuration = 120; // 2 minutes — Hobby supports up to 300s

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { devotionalId, voiceId, sections } = body as {
      devotionalId: string;
      voiceId?: string;
      sections?: SectionName[];
    };

    if (!devotionalId) {
      return NextResponse.json(
        { error: 'devotionalId is required' },
        { status: 400 }
      );
    }

    // Run generation in background — respond immediately
    after(async () => {
      try {
        await generateDevotionalAudio(devotionalId, { voiceId, sections });
      } catch (err) {
        console.error('Background audio generation failed:', err);
      }
    });

    return NextResponse.json({
      status: 'processing',
      devotionalId,
      message: 'Audio generation started. Poll /api/admin/audio/status for progress.',
    });
  } catch (err) {
    console.error('Audio generate error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
