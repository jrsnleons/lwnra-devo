import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const items = await prisma.devotional.findMany({
      orderBy: { createdTime: 'desc' }
    });

    // Pull the health check state row from Neon
    const statusRecord = await prisma.systemMeta.findUnique({
      where: { key: 'FB_TOKEN_STATUS' }
    });

    // Send both data points back to the client-side dashboard
    return NextResponse.json({
      devotionals: items,
      tokenStatus: statusRecord ? statusRecord.value : 'ACTIVE'
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
