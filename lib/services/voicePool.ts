/**
 * Voice Pool Service
 *
 * Manages the pool of ElevenLabs voices used for random selection per devotional.
 * Also handles OUTRO audio caching — since the OUTRO text is identical every day,
 * we generate it once per voice and reuse it forever.
 */

import { prisma } from '../db';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface WordTimestamp {
  word: string;
  startTime: number;
  endTime: number;
}

export interface SentenceTimestamp {
  text: string;
  startTime: number;
  endTime: number;
  words?: WordTimestamp[];
}

export interface VoicePoolEntry {
  id: string;
  voiceId: string;
  name: string;
  gender: string | null;
  style: string | null;
  isActive: boolean;
  outroAudioUrl: string | null;
  outroDuration: number | null;
  outroSentences: SentenceTimestamp[] | null;
  createdAt: Date;
}

export interface OutroCache {
  audioUrl: string;
  duration: number;
  sentences: SentenceTimestamp[];
}

export interface AddVoiceInput {
  voiceId: string;
  name: string;
  gender?: string;
  style?: string;
}

export interface UpdateVoiceInput {
  name?: string;
  gender?: string;
  style?: string;
  isActive?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map a Prisma VoicePool record to our typed VoicePoolEntry. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapToEntry(record: any): VoicePoolEntry {
  return {
    id: record.id,
    voiceId: record.voiceId,
    name: record.name,
    gender: record.gender,
    style: record.style,
    isActive: record.isActive,
    outroAudioUrl: record.outroAudioUrl,
    outroDuration: record.outroDuration,
    outroSentences: record.outroSentences as SentenceTimestamp[] | null,
    createdAt: record.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Voice selection
// ---------------------------------------------------------------------------

/**
 * Pick a random active voice from the pool.
 * @throws If no active voices are configured.
 */
export async function pickRandomVoice(): Promise<VoicePoolEntry> {
  const voices = await prisma.voicePool.findMany({
    where: { isActive: true },
  });

  if (voices.length === 0) {
    throw new Error(
      'No active voices in the pool. Add voices via the admin dashboard before generating audio.'
    );
  }

  const randomIndex = Math.floor(Math.random() * voices.length);
  return mapToEntry(voices[randomIndex]);
}

// ---------------------------------------------------------------------------
// OUTRO cache
// ---------------------------------------------------------------------------

// Which model made a voice's cached OUTRO. Kept in SystemMeta (no migration);
// a cache with no record predates model choice and is regenerated once.
const outroModelKey = (voiceId: string) => `OUTRO_MODEL:${voiceId}`;

/**
 * Check if a cached OUTRO exists for the given voice, made with the given model.
 */
export async function getOutroCache(voiceId: string, modelId: string): Promise<OutroCache | null> {
  const [voice, madeWith] = await Promise.all([
    prisma.voicePool.findUnique({ where: { voiceId } }),
    prisma.systemMeta.findUnique({ where: { key: outroModelKey(voiceId) } }),
  ]);

  if (!voice || !voice.outroAudioUrl || !voice.outroDuration || madeWith?.value !== modelId) {
    return null;
  }

  return {
    audioUrl: voice.outroAudioUrl,
    duration: voice.outroDuration,
    sentences: (voice.outroSentences as unknown as SentenceTimestamp[]) || [],
  };
}

/**
 * Cache the generated OUTRO audio for a voice so it can be reused
 * without spending ElevenLabs credits.
 */
export async function cacheOutro(
  voiceId: string,
  modelId: string,
  audioUrl: string,
  duration: number,
  sentences: SentenceTimestamp[]
): Promise<void> {
  await prisma.voicePool.update({
    where: { voiceId },
    data: {
      outroAudioUrl: audioUrl,
      outroDuration: duration,
      outroSentences: JSON.parse(JSON.stringify(sentences)),
    },
  });
  await prisma.systemMeta.upsert({
    where: { key: outroModelKey(voiceId) },
    update: { value: modelId },
    create: { key: outroModelKey(voiceId), value: modelId },
  });

  console.log(`Voice pool: Cached OUTRO for voice ${voiceId}`);
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

/**
 * Add a new voice to the pool.
 * @throws If the voiceId already exists.
 */
export async function addVoice(data: AddVoiceInput): Promise<VoicePoolEntry> {
  // Check uniqueness
  const existing = await prisma.voicePool.findUnique({
    where: { voiceId: data.voiceId },
  });

  if (existing) {
    throw new Error(`Voice ${data.voiceId} already exists in the pool as "${existing.name}".`);
  }

  const record = await prisma.voicePool.create({
    data: {
      voiceId: data.voiceId,
      name: data.name,
      gender: data.gender,
      style: data.style,
    },
  });

  console.log(`Voice pool: Added "${data.name}" (${data.voiceId})`);
  return mapToEntry(record);
}

/**
 * Update a voice's metadata or active status.
 */
export async function updateVoice(
  id: string,
  data: UpdateVoiceInput
): Promise<VoicePoolEntry> {
  const record = await prisma.voicePool.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.gender !== undefined && { gender: data.gender }),
      ...(data.style !== undefined && { style: data.style }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
  });

  return mapToEntry(record);
}

/**
 * Remove a voice from the pool.
 * Returns the outroAudioUrl so the caller can clean up the R2 file.
 */
export async function removeVoice(
  id: string
): Promise<{ outroAudioUrl: string | null }> {
  const record = await prisma.voicePool.delete({
    where: { id },
  });

  console.log(`Voice pool: Removed "${record.name}" (${record.voiceId})`);
  return { outroAudioUrl: record.outroAudioUrl };
}

/**
 * List all voices, optionally including inactive ones.
 */
export async function listVoices(
  includeInactive = true
): Promise<VoicePoolEntry[]> {
  const where = includeInactive ? {} : { isActive: true };

  const records = await prisma.voicePool.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  return records.map(mapToEntry);
}

/**
 * Find a voice by its ElevenLabs voice ID (not our internal DB id).
 */
export async function getVoiceByElevenLabsId(
  voiceId: string
): Promise<VoicePoolEntry | null> {
  const record = await prisma.voicePool.findUnique({
    where: { voiceId },
  });

  return record ? mapToEntry(record) : null;
}
