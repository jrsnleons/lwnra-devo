/**
 * GET  /api/admin/audio/settings  The narration defaults and the models to pick from.
 * POST /api/admin/audio/settings  Save the default model and/or voice.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getNarrationDefaults, saveNarrationDefaults } from '@/lib/services/narrationSettings';
import { TTS_MODELS } from '@/lib/services/ttsModels';

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    return NextResponse.json({ ...(await getNarrationDefaults()), models: TTS_MODELS });
  } catch (err) {
    console.error('Narration settings error:', err);
    return NextResponse.json({ error: 'Could not load the narration settings.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { modelId, voiceId } = (await request.json()) as { modelId?: string; voiceId?: string | null };
    await saveNarrationDefaults({ modelId, voiceId });
    return NextResponse.json({ ...(await getNarrationDefaults()), models: TTS_MODELS });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save the narration settings.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
