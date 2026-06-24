import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { backfillAllScriptures } from '@/lib/services/bibleService';

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const result = await backfillAllScriptures();
    return NextResponse.json({
      success: true,
      message: `Backfill complete. ${result.success} succeeded, ${result.failed} failed, ${result.skipped} skipped out of ${result.total} total.`,
      stats: result,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
