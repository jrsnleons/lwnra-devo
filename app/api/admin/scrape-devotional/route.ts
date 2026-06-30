import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { fetchScriptureTranslations } from '@/lib/services/bibleService';

/**
 * Fetch all translations for a scripture reference WITHOUT persisting them.
 * The CMS editor calls this to populate the verse text fields so an admin can
 * review and then Save. Save (edit-devotional) is what actually persists.
 */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { reference } = await request.json();

    if (!reference || typeof reference !== 'string' || !reference.trim()) {
      return NextResponse.json(
        { success: false, error: 'A scripture reference is required.' },
        { status: 400 }
      );
    }

    const { verses, errors } = await fetchScriptureTranslations(reference.trim());

    const fetchedCount = Object.keys(verses).length;
    if (fetchedCount === 0) {
      return NextResponse.json(
        { success: false, error: 'No verses could be fetched for that reference. Double-check the reference.' },
        { status: 422 }
      );
    }

    return NextResponse.json({ success: true, verses, errors });
  } catch (error: any) {
    // Unparseable reference (or unexpected failure).
    return NextResponse.json({ success: false, error: error.message }, { status: 422 });
  }
}
