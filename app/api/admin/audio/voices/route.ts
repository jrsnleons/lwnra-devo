/**
 * GET  /api/admin/audio/voices     — List all voices in pool
 * POST /api/admin/audio/voices     — Add a voice to the pool
 */

import { NextRequest, NextResponse } from 'next/server';
import { listVoices, addVoice } from '@/lib/services/voicePool';
import { validateVoiceId } from '@/lib/services/elevenlabs';

export async function GET(req: NextRequest) {
  const includeInactive = req.nextUrl.searchParams.get('includeInactive') !== 'false';

  try {
    const voices = await listVoices(includeInactive);
    return NextResponse.json({ voices });
  } catch (err) {
    console.error('Voice list error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { voiceId, name, gender, style } = body as {
      voiceId: string;
      name: string;
      gender?: string;
      style?: string;
    };

    if (!voiceId || !name) {
      return NextResponse.json(
        { error: 'voiceId and name are required' },
        { status: 400 }
      );
    }

    // Validate the voice ID against ElevenLabs
    const isValid = await validateVoiceId(voiceId);
    if (!isValid) {
      return NextResponse.json(
        { error: `Voice ID "${voiceId}" is not valid or accessible on your ElevenLabs account.` },
        { status: 400 }
      );
    }

    const voice = await addVoice({ voiceId, name, gender, style });
    return NextResponse.json({ voice }, { status: 201 });
  } catch (err) {
    console.error('Voice add error:', err);
    const message = err instanceof Error ? err.message : 'Internal error';
    const status = message.includes('already exists') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
