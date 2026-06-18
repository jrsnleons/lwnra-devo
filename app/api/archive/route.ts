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

    return NextResponse.json(devotionals);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
