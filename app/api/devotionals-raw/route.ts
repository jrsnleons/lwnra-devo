import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const devotionals = await prisma.devotional.findMany({
      orderBy: { createdTime: 'desc' }
    });

    const statusRecord = await prisma.systemMeta.findUnique({
      where: { key: 'FB_TOKEN_STATUS' }
    });

    return NextResponse.json({
      devotionals,
      tokenStatus: statusRecord?.value || 'ACTIVE'
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
