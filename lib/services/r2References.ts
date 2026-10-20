/**
 * Which database rows point at a stored file. Narration files are referenced by
 * URL (DevotionalAudio.audioUrl, VoicePool.outroAudioUrl), and the object path
 * of that URL is the R2 key, so a row matches when its URL ends with "/<key>".
 */

import { prisma } from '@/lib/db';

export interface FileReference {
  kind: 'devotional-audio' | 'voice-outro';
  /** Human text, e.g. "Hope in Waiting · Prayer". */
  label: string;
}

const endsWithKey = (url: string, key: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname).replace(/^\/+/, '') === key;
  } catch {
    return url.endsWith(`/${key}`);
  }
};

const SECTION_LABEL: Record<string, string> = {
  INTRO: 'Introduction',
  SCRIPTURE: 'The Passage',
  REFLECTION: 'Reflect & Apply',
  EXPOSITION: 'Today’s Word',
  PRAYER: 'Prayer',
  OUTRO: 'Closing',
};

/** For each key, the places that use it. Keys nothing uses are absent from the map. */
export async function findReferences(keys: string[]): Promise<Map<string, FileReference[]>> {
  const found = new Map<string, FileReference[]>();
  if (keys.length === 0) return found;
  const urlMatch = keys.map(k => ({ endsWith: `/${k}` }));

  const [audio, outros] = await Promise.all([
    prisma.devotionalAudio.findMany({
      where: { OR: urlMatch.map(m => ({ audioUrl: m })) },
      select: { audioUrl: true, section: true, devotional: { select: { title: true } } },
    }),
    prisma.voicePool.findMany({
      where: { OR: urlMatch.map(m => ({ outroAudioUrl: m })) },
      select: { outroAudioUrl: true, name: true },
    }),
  ]);

  const add = (key: string, ref: FileReference) => found.set(key, [...(found.get(key) ?? []), ref]);
  for (const row of audio) {
    const key = keys.find(k => endsWithKey(row.audioUrl, k));
    if (key) add(key, { kind: 'devotional-audio', label: `${row.devotional?.title || 'A devotional'} · ${SECTION_LABEL[row.section] ?? row.section}` });
  }
  for (const row of outros) {
    const key = keys.find(k => row.outroAudioUrl && endsWithKey(row.outroAudioUrl, k));
    if (key) add(key, { kind: 'voice-outro', label: `${row.name}’s closing (shared by every devotional using this voice)` });
  }
  return found;
}

/**
 * After files are deleted, drop the rows that pointed at them so the reader
 * doesn't offer narration that can't play. Mirrors the single-section delete in
 * app/api/admin/audio/files.
 */
export async function clearReferences(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const urlMatch = keys.map(k => ({ endsWith: `/${k}` }));

  const rows = await prisma.devotionalAudio.findMany({
    where: { OR: urlMatch.map(m => ({ audioUrl: m })) },
    select: { id: true, devotionalId: true, audioUrl: true },
  });
  const hit = rows.filter(r => keys.some(k => endsWithKey(r.audioUrl, k)));
  if (hit.length > 0) {
    await prisma.devotionalAudio.deleteMany({ where: { id: { in: hit.map(r => r.id) } } });
    for (const devotionalId of new Set(hit.map(r => r.devotionalId))) {
      const remaining = await prisma.devotionalAudio.count({ where: { devotionalId, status: 'READY' } });
      await prisma.devotional.update({
        where: { id: devotionalId },
        data: remaining > 0 ? { audioStatus: 'PARTIAL' } : { audioStatus: null, audioVoiceId: null },
      });
    }
  }

  const outros = await prisma.voicePool.findMany({
    where: { OR: urlMatch.map(m => ({ outroAudioUrl: m })) },
    select: { id: true, outroAudioUrl: true },
  });
  const outroHit = outros.filter(o => o.outroAudioUrl && keys.some(k => endsWithKey(o.outroAudioUrl!, k)));
  if (outroHit.length > 0) {
    await prisma.voicePool.updateMany({
      where: { id: { in: outroHit.map(o => o.id) } },
      data: { outroAudioUrl: null, outroDuration: null, outroSentences: undefined },
    });
  }
}

/**
 * Every file in `files` that no database row points at. A row's URL counts for
 * a key when the URL's path is the key, or ends with "/<key>" (a CDN prefix),
 * so a file is only called unused when no stored URL could be pointing at it.
 */
export async function findUnusedKeys(keys: string[]): Promise<string[]> {
  const [audio, outros] = await Promise.all([
    prisma.devotionalAudio.findMany({ select: { audioUrl: true } }),
    prisma.voicePool.findMany({ where: { outroAudioUrl: { not: null } }, select: { outroAudioUrl: true } }),
  ]);
  const used = new Set<string>();
  for (const url of [...audio.map(a => a.audioUrl), ...outros.map(o => o.outroAudioUrl!)]) {
    let path: string;
    try {
      path = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, '');
    } catch {
      path = url;
    }
    // Every tail of the path, so "cdn/audio/x.mp3" also marks "audio/x.mp3".
    const parts = path.split('/');
    for (let i = 0; i < parts.length; i++) used.add(parts.slice(i).join('/'));
  }
  return keys.filter(k => !used.has(k));
}
