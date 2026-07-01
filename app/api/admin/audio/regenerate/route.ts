/**
 * POST /api/admin/audio/regenerate
 *
 * Re-generate a single section's audio. Supports optional custom script override.
 */

import { NextRequest, NextResponse } from 'next/server';
import { after } from 'next/server';
import { regenerateSection } from '@/lib/services/audioGenerator';
import { SECTION_ORDER, type SectionName } from '@/lib/services/audioScriptBuilder';

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { devotionalId, section, voiceId, customScript } = body as {
      devotionalId: string;
      section: SectionName;
      voiceId?: string;
      customScript?: string;
    };

    if (!devotionalId || !section) {
      return NextResponse.json(
        { error: 'devotionalId and section are required' },
        { status: 400 }
      );
    }

    if (!SECTION_ORDER.includes(section)) {
      return NextResponse.json(
        { error: `Invalid section: ${section}. Must be one of: ${SECTION_ORDER.join(', ')}` },
        { status: 400 }
      );
    }

    after(async () => {
      try {
        await regenerateSection(devotionalId, section, { voiceId, customScript });
      } catch (err) {
        console.error(`Background re-generation of ${section} failed:`, err);
      }
    });

    return NextResponse.json({
      status: 'processing',
      devotionalId,
      section,
      message: `Re-generating ${section}. Poll status for progress.`,
    });
  } catch (err) {
    console.error('Audio regenerate error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
