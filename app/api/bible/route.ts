import { NextRequest, NextResponse } from 'next/server';
import { parseScriptureReference, fetchVerses } from '@/lib/services/bibleService';
import { getBibleSettings } from '@/lib/services/translationSettings';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const reference = searchParams.get('reference');
  const settings = await getBibleSettings();
  const translation = searchParams.get('translation')?.toUpperCase() || settings.translations[0];

  // Only translations the admin has switched on, so this can't be used to ask the provider for anything else.
  if (!settings.translations.includes(translation)) {
    return NextResponse.json({ error: `Translation not available: ${translation}` }, { status: 400 });
  }

  if (!reference) {
    return NextResponse.json({ error: "Missing reference parameter" }, { status: 400 });
  }

  const parsed = parseScriptureReference(reference);
  if (!parsed) {
    return NextResponse.json({ error: `Could not parse reference: "${reference}"` }, { status: 400 });
  }

  const { bookId, chapter, startVerse, endChapter, endVerse } = parsed;

  try {
    const text = await fetchVerses(translation, bookId, chapter, startVerse, endVerse, settings.provider, endChapter);
    
    // Parse the output back into verse lines for the client-side UI
    const verses = text.split('\n').map(line => {
      const match = line.match(/^(\d+)\s+(.*)$/);
      if (match) {
        return {
          verse: parseInt(match[1], 10),
          text: match[2]
        };
      }
      return {
        verse: 0,
        text: line
      };
    }).filter(v => v.text.trim() !== '');

    return NextResponse.json({
      reference,
      translation,
      text,
      verses
    }, {
      // Scripture doesn't change: let the CDN answer repeat lookups.
      headers: { 'Cache-Control': 'public, s-maxage=604800, stale-while-revalidate=86400' },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch verses" }, { status: 500 });
  }
}
