/**
 * Which Bible translations the site offers and which service fetches them.
 * Stored in SystemMeta so no migration is needed.
 */

import { prisma } from '@/lib/db';
import {
  DEFAULT_PROVIDER,
  isProviderId,
  normalizeCode,
  parseTranslationList,
  withRequired,
  type ProviderId,
} from '@/lib/translations';

export const TRANSLATIONS_KEY = 'BIBLE_TRANSLATIONS';
export const PROVIDER_KEY = 'BIBLE_PROVIDER';

export interface BibleSettings {
  translations: string[];
  provider: ProviderId;
}

export async function getBibleSettings(): Promise<BibleSettings> {
  const rows = await prisma.systemMeta.findMany({ where: { key: { in: [TRANSLATIONS_KEY, PROVIDER_KEY] } } });
  const saved = new Map(rows.map(r => [r.key, r.value]));
  const provider = saved.get(PROVIDER_KEY);
  return {
    translations: parseTranslationList(saved.get(TRANSLATIONS_KEY)),
    provider: isProviderId(provider) ? provider : DEFAULT_PROVIDER,
  };
}

async function put(key: string, value: string) {
  await prisma.systemMeta.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function saveTranslations(codes: string[]): Promise<void> {
  // ESV is always kept, whatever list is passed in.
  const clean = withRequired(Array.from(new Set(codes.map(normalizeCode).filter((c): c is string => c !== null))));
  await put(TRANSLATIONS_KEY, JSON.stringify(clean));
}

export async function saveProvider(provider: string): Promise<void> {
  if (!isProviderId(provider)) throw new Error(`Unknown provider: ${provider}`);
  await put(PROVIDER_KEY, provider);
}
