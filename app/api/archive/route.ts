import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const devotionals = await prisma.devotional.findMany({
      where: {
        OR: [
          { publishAt: null },
          { publishAt: { lte: new Date() } },
        ],
      },
      select: {
        id: true,
        title: true,
        createdTime: true,
      },
      orderBy: {
        createdTime: 'desc',
      },
    });

    return NextResponse.json(devotionals, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
