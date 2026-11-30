/**
 * GET /api/admin/audio/script/[devotionalId]  — Preview auto-built scripts
 * PUT /api/admin/audio/script/[devotionalId]  — Save admin-edited script overrides
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { buildAudioSections } from '@/lib/services/audioScriptBuilder';
import { stripSSML } from '@/lib/services/elevenlabs';
import { withStringLists } from '@/lib/stringList';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ devotionalId: string }> }
) {
  const { devotionalId } = await params;

  try {
    const devotional = await prisma.devotional.findUnique({
      where: { id: devotionalId },
    });

    if (!devotional) {
      return NextResponse.json({ error: 'Devotional not found' }, { status: 404 });
    }

    const overrides = devotional.scriptOverrides as Record<string, string> | null;
    const sections = buildAudioSections(withStringLists(devotional), overrides);

    return NextResponse.json({
      devotionalId,
      title: devotional.title,
      sections: sections.map((s) => ({
        section: s.section,
        sectionIndex: s.sectionIndex,
        scriptText: s.scriptText,
        sentences: s.sentences,
        characters: stripSSML(s.scriptText).length,
        isOverridden: !!(overrides && overrides[s.section]),
      })),
      totalCharacters: sections.reduce(
        (sum, s) => sum + stripSSML(s.scriptText).length,
        0
      ),
    });
  } catch (err) {
    console.error('Script preview error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ devotionalId: string }> }
) {
  const { devotionalId } = await params;

  try {
    const body = await req.json();
    const { overrides } = body as { overrides: Record<string, string> };

    if (!overrides || typeof overrides !== 'object') {
      return NextResponse.json(
        { error: 'overrides object is required' },
        { status: 400 }
      );
    }

    // Merge with existing overrides (don't wipe ones not sent)
    const devotional = await prisma.devotional.findUnique({
      where: { id: devotionalId },
      select: { scriptOverrides: true },
    });

    if (!devotional) {
      return NextResponse.json({ error: 'Devotional not found' }, { status: 404 });
    }

    const existing = (devotional.scriptOverrides as Record<string, string>) || {};
    const merged = { ...existing, ...overrides };

    // Remove empty overrides (reset to auto-build)
    for (const key of Object.keys(merged)) {
      if (!merged[key] || merged[key].trim() === '') {
        delete merged[key];
      }
    }

    await prisma.devotional.update({
      where: { id: devotionalId },
      data: {
        scriptOverrides: Object.keys(merged).length > 0 ? merged : Prisma.DbNull,
      },
    });

    return NextResponse.json({
      devotionalId,
      overrides: merged,
      message: 'Script overrides saved.',
    });
  } catch (err) {
    console.error('Script save error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal error' },
      { status: 500 }
    );
  }
}
