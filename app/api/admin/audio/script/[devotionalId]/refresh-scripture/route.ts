/**
 * POST /api/admin/audio/script/[devotionalId]/refresh-scripture
 *
 * Re-fetch the devotional's scripture from the Bible provider, replace the
 * stored verses with it, and drop any hand-edited SCRIPTURE script so the
 * narration is rebuilt from the fresh text. The caller then regenerates the
 * SCRIPTURE audio.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { fetchVerses, parseScriptureReference } from '@/lib/services/bibleService';
import { getBibleSettings } from '@/lib/services/translationSettings';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ devotionalId: string }> }
) {
  const { devotionalId } = await params;

  try {
    const devotional = await prisma.devotional.findUnique({
      where: { id: devotionalId },
      select: { scripture: true, scriptOverrides: true },
    });
    if (!devotional) {
      return NextResponse.json({ error: 'Devotional not found' }, { status: 404 });
    }

    const parsed = parseScriptureReference(devotional.scripture);
    if (!parsed) {
      return NextResponse.json(
        { error: `Could not read the reference "${devotional.scripture}". Fix it in the devotional first.` },
        { status: 400 }
      );
    }

    const { translations, provider } = await getBibleSettings();
    const translation = translations[0];
    const verseText = await fetchVerses(translation, parsed.bookId, parsed.chapter, parsed.startVerse, parsed.endVerse, provider, parsed.endChapter);
    const verses = verseText.split('\n').map((v) => v.trim()).filter(Boolean);

    const overrides = { ...((devotional.scriptOverrides as Record<string, string> | null) ?? {}) };
    delete overrides.SCRIPTURE;

    await prisma.$transaction([
      prisma.devotional.update({
        where: { id: devotionalId },
        data: {
          verses,
          scriptOverrides: Object.keys(overrides).length > 0 ? overrides : Prisma.DbNull,
        },
      }),
      prisma.scriptureVerse.upsert({
        where: { devotionalId_translation: { devotionalId, translation } },
        update: { verseText, reference: devotional.scripture },
        create: { devotionalId, translation, reference: devotional.scripture, verseText },
      }),
    ]);

    return NextResponse.json({ devotionalId, translation, verseCount: verses.length });
  } catch (err) {
    console.error('Scripture refresh error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not fetch the scripture.' },
      { status: 500 }
    );
  }
}
