/**
 * PUT    /api/admin/audio/voices/[id]  — Update voice metadata or active status
 * DELETE /api/admin/audio/voices/[id]  — Remove voice from pool
 */

import { NextRequest, NextResponse } from 'next/server';
import { updateVoice, removeVoice } from '@/lib/services/voicePool';
import { deleteAudio } from '@/lib/services/r2Storage';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await req.json();
    const { name, gender, style, isActive } = body as {
      name?: string;
      gender?: string;
      style?: string;
      isActive?: boolean;
    };

    const voice = await updateVoice(id, { name, gender, style, isActive });
    return NextResponse.json({ voice });
  } catch (err) {
    console.error('Voice update error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const { outroAudioUrl } = await removeVoice(id);

    // Clean up cached OUTRO file from R2 if it exists
    if (outroAudioUrl) {
      try {
        // Extract the key from the URL
        const url = new URL(outroAudioUrl);
        const key = url.pathname.slice(1); // Remove leading /
        // We need devotionalId and section to use deleteAudio, but cached OUTROs
        // are stored under the voice. For now, just log it.
        console.log(`Voice deleted. Cached OUTRO URL was: ${outroAudioUrl} (key: ${key})`);
      } catch {
        // URL parsing failed, skip cleanup
      }
    }

    return NextResponse.json({ deleted: id });
  } catch (err) {
    console.error('Voice delete error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
