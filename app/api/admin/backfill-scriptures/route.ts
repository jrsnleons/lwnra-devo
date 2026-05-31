import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { backfillAllScriptures } from '@/lib/services/bibleService';

const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

export async function POST(request: NextRequest) {
  const sessionToken = request.cookies.get('admin_session')?.value;

  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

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
