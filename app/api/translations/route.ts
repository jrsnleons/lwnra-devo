import { NextResponse } from 'next/server';
import { getBibleSettings } from '@/lib/services/translationSettings';

/** The translations readers can choose from, in the order the admin set. */
export async function GET() {
  const { translations } = await getBibleSettings();
  return NextResponse.json({ translations }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
