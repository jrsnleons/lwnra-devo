/**
 * GET /api/admin/audio/files                         — List all audio files + storage stats
 * GET /api/admin/audio/files?devotionalId=xxx         — Files for a specific devotional
 * DELETE /api/admin/audio/files?devotionalId=xxx      — Delete all audio for a devotional
 * DELETE /api/admin/audio/files?devotionalId=xxx&section=INTRO — Delete one section
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  listFiles,
  getStorageStats,
  deleteAudio,
  deleteDevotionalAudio,
} from '@/lib/services/r2Storage';

export async function GET(req: NextRequest) {
  const devotionalId = req.nextUrl.searchParams.get('devotionalId');

  try {
    if (devotionalId) {
      // List files for a specific devotional
      const files = await listFiles(`audio/${devotionalId}/`);
      const dbRecords = await prisma.devotionalAudio.findMany({
        where: { devotionalId },
        orderBy: { sectionIndex: 'asc' },
        select: {
          section: true,
          audioUrl: true,
          audioDuration: true,
          status: true,
          generatedAt: true,
        },
      });

      return NextResponse.json({ devotionalId, files, dbRecords });
    }

    // List all files + storage stats
    const [files, stats] = await Promise.all([
      listFiles('audio/'),
      getStorageStats(),
    ]);

    // Group files by devotional
    const grouped: Record<string, { files: typeof files; totalSize: number }> = {};
    for (const f of files) {
      const parts = f.key.split('/');
      const devId = parts[1] || 'unknown';
      if (!grouped[devId]) grouped[devId] = { files: [], totalSize: 0 };
      grouped[devId].files.push(f);
      grouped[devId].totalSize += f.sizeBytes;
    }

    // Attach titles and dates so the list reads as devotionals, not storage ids.
    const meta = await prisma.devotional.findMany({
      where: { id: { in: Object.keys(grouped) } },
      select: { id: true, title: true, createdTime: true },
    });
    const byId = new Map(meta.map(m => [m.id, m]));
    const devotionals = Object.fromEntries(
      Object.entries(grouped).map(([id, g]) => [
        id,
        { ...g, title: byId.get(id)?.title ?? null, createdTime: byId.get(id)?.createdTime ?? null },
      ])
    );

    return NextResponse.json({
      stats,
      devotionals,
    });
  } catch (err) {
    console.error('Audio files list error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const devotionalId = req.nextUrl.searchParams.get('devotionalId');
  const section = req.nextUrl.searchParams.get('section');

  if (!devotionalId) {
    return NextResponse.json(
      { error: 'devotionalId is required' },
      { status: 400 }
    );
  }

  try {
    if (section) {
      // Delete single section
      await deleteAudio(devotionalId, section);
      await prisma.devotionalAudio.delete({
        where: { devotionalId_section: { devotionalId, section } },
      }).catch(() => {}); // Ignore if DB record doesn't exist

      // Check remaining sections to update status
      const remaining = await prisma.devotionalAudio.count({
        where: { devotionalId, status: 'READY' },
      });

      await prisma.devotional.update({
        where: { id: devotionalId },
        data: { audioStatus: remaining > 0 ? 'PARTIAL' : null },
      });

      return NextResponse.json({ deleted: `${devotionalId}/${section}` });
    }

    // Delete all audio for devotional
    await deleteDevotionalAudio(devotionalId);
    await prisma.devotionalAudio.deleteMany({ where: { devotionalId } });
    await prisma.devotional.update({
      where: { id: devotionalId },
      data: { audioStatus: null, audioVoiceId: null },
    });

    return NextResponse.json({ deleted: devotionalId, allSections: true });
  } catch (err) {
    console.error('Audio file delete error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
