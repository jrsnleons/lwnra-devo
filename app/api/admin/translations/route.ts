import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { DEVOTIONALS_TAG } from '@/lib/queries';
import { fetchVerses } from '@/lib/services/bibleService';
import { getBibleSettings, saveProvider, saveTranslations } from '@/lib/services/translationSettings';
import { isProviderId, normalizeCode, REQUIRED_TRANSLATION, type ProviderId } from '@/lib/translations';

// John 3:16 exists in every translation, so it is a cheap "does this provider have it?" check.
async function check(provider: ProviderId, code: string): Promise<string | null> {
  try {
    await fetchVerses(code, 43, 3, 16, 16, provider);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Could not reach the provider.';
  }
}

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

/**
 * Manage the Bible translations and the provider that supplies them.
 * { action: 'add', code } | { action: 'remove', code, deleteText? } |
 * { action: 'provider', provider } | { action: 'test', code, provider? }
 */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const settings = await getBibleSettings();

    if (body.action === 'add') {
      const code = normalizeCode(body.code);
      if (!code) return fail('Use the version’s short code, such as KJV or NKJV (letters and numbers only).');
      if (settings.translations.includes(code)) return fail(`${code} is already on the list.`);
      const problem = await check(settings.provider, code);
      if (problem) return fail(`${code} could not be loaded from the current provider, so it was not added. ${problem}`, 422);
      await saveTranslations([...settings.translations, code]);
    } else if (body.action === 'remove') {
      const code = normalizeCode(body.code);
      if (!code || !settings.translations.includes(code)) return fail('That translation is not on the list.');
      if (code === REQUIRED_TRANSLATION) return fail(`${REQUIRED_TRANSLATION} can’t be removed. The audio narration and the reader depend on it.`);
      await saveTranslations(settings.translations.filter(t => t !== code));
      // The saved text stays unless asked for, so adding it back later is instant.
      if (body.deleteText === true) await prisma.scriptureVerse.deleteMany({ where: { translation: code } });
    } else if (body.action === 'provider') {
      if (!isProviderId(body.provider)) return fail('Unknown provider.');
      // Never switch to a provider that can't load ESV: narration and the reader depend on it.
      const problem = await check(body.provider, REQUIRED_TRANSLATION);
      if (problem) return fail(`That provider can’t load ${REQUIRED_TRANSLATION}, which the site requires, so it was not switched. ${problem}`, 422);
      await saveProvider(body.provider);
    } else if (body.action === 'test') {
      const code = normalizeCode(body.code);
      if (!code) return fail('Not a valid translation code.');
      const provider = isProviderId(body.provider) ? body.provider : settings.provider;
      const problem = await check(provider, code);
      return NextResponse.json({ success: !problem, error: problem ?? undefined });
    } else {
      return fail('Unknown action.');
    }

    revalidateTag(DEVOTIONALS_TAG, {});
    return NextResponse.json({ success: true, settings: await getBibleSettings() });
  } catch (error: any) {
    return fail(error.message || 'Could not save.', 500);
  }
}
