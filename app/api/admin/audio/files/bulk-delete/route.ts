/**
 * POST /api/admin/audio/files/bulk-delete
 *
 * Bulk delete audio for multiple devotionals (R2 + DB).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { bulkDelete } from '@/lib/services/r2Storage';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { devotionalIds } = body as { devotionalIds: string[] };

    if (!devotionalIds || !Array.isArray(devotionalIds) || devotionalIds.length === 0) {
      return NextResponse.json(
        { error: 'devotionalIds array is required' },
        { status: 400 }
      );
    }

    // Delete from R2
    const r2Result = await bulkDelete(devotionalIds);

    // Delete DB records
    await prisma.devotionalAudio.deleteMany({
      where: { devotionalId: { in: devotionalIds } },
    });

    // Reset devotional statuses
    await prisma.devotional.updateMany({
      where: { id: { in: devotionalIds } },
      data: { audioStatus: null, audioVoiceId: null },
    });

    return NextResponse.json({
      deleted: r2Result.deleted,
      errors: r2Result.errors,
      totalRequested: devotionalIds.length,
    });
  } catch (err) {
    console.error('Bulk delete error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
