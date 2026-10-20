/**
 * GET  /api/admin/audio/library?source=library|account&search=&gender=&age=&accent=&useCase=&page=
 *      Browse ElevenLabs voices, marking the ones already in the pool.
 * POST /api/admin/audio/library  { voiceId, ownerId, name, gender, style }
 *      Add a browsed voice to the narration pool (copying library voices into the account first).
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { addVoice } from '@/lib/services/voicePool';
import { addToAccount, browseVoices, type VoiceSource } from '@/lib/services/voiceLibrary';

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const p = request.nextUrl.searchParams;
  const source: VoiceSource = p.get('source') === 'account' ? 'account' : 'library';
  const get = (k: string) => p.get(k)?.slice(0, 80) || undefined;
  try {
    const page = await browseVoices(source, {
      search: get('search'),
      gender: get('gender'),
      age: get('age'),
      accent: get('accent'),
      useCase: get('useCase'),
      page: get('page'),
    });
    const inPool = new Set((await prisma.voicePool.findMany({ select: { voiceId: true } })).map(v => v.voiceId));
    return NextResponse.json({
      ...page,
      voices: page.voices.map(v => ({ ...v, inPool: inPool.has(v.voiceId) })),
    });
  } catch (err) {
    console.error('Voice library error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not load voices.' }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const { voiceId, ownerId, name, gender, style } = (await request.json()) as {
      voiceId?: string;
      ownerId?: string | null;
      name?: string;
      gender?: string;
      style?: string;
    };
    if (!voiceId || !name?.trim()) {
      return NextResponse.json({ error: 'A voice and a name are required.' }, { status: 400 });
    }
    const accountVoiceId = await addToAccount({ voiceId, ownerId: ownerId ?? null, name: name.trim() });
    const voice = await addVoice({
      voiceId: accountVoiceId,
      name: name.trim(),
      gender: gender === 'male' || gender === 'female' ? gender : undefined,
      style: style?.slice(0, 40) || undefined,
    });
    return NextResponse.json({ voice }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not add the voice.';
    return NextResponse.json({ error: message }, { status: message.includes('already exists') ? 409 : 400 });
  }
}
