/**
 * The narration defaults the admin chooses: which ElevenLabs model reads the
 * devotionals and, optionally, one voice to always use instead of rotating
 * through the pool. Stored in SystemMeta so no migration is needed.
 */

import { prisma } from '@/lib/db';
import { BUILT_IN_MODEL, findModel } from './ttsModels';

const MODEL_KEY = 'TTS_MODEL_ID';
const VOICE_KEY = 'TTS_DEFAULT_VOICE_ID';

export interface NarrationDefaults {
  /** The model used when a generation doesn't ask for one. */
  modelId: string;
  /** Where that model came from, so the admin can explain it. */
  modelSource: 'admin' | 'environment' | 'built-in';
  /** A pool voice to always use, or null to rotate through active voices. */
  voiceId: string | null;
}

export async function getNarrationDefaults(): Promise<NarrationDefaults> {
  const rows = await prisma.systemMeta.findMany({ where: { key: { in: [MODEL_KEY, VOICE_KEY] } } });
  const saved = new Map(rows.map((r) => [r.key, r.value]));

  const adminModel = saved.get(MODEL_KEY);
  const envModel = process.env.ELEVENLABS_MODEL_ID;
  const [modelId, modelSource]: [string, NarrationDefaults['modelSource']] =
    adminModel && findModel(adminModel) ? [adminModel, 'admin']
    : envModel ? [envModel, 'environment']
    : [BUILT_IN_MODEL, 'built-in'];

  return { modelId, modelSource, voiceId: saved.get(VOICE_KEY) || null };
}

export async function saveNarrationDefaults(input: { modelId?: string; voiceId?: string | null }): Promise<void> {
  if (input.modelId !== undefined) {
    if (!findModel(input.modelId)) throw new Error(`Unknown model: ${input.modelId}`);
    await prisma.systemMeta.upsert({
      where: { key: MODEL_KEY },
      update: { value: input.modelId },
      create: { key: MODEL_KEY, value: input.modelId },
    });
  }
  if (input.voiceId !== undefined) {
    const value = input.voiceId ?? '';
    if (value && !(await prisma.voicePool.findUnique({ where: { voiceId: value } }))) {
      throw new Error('That voice is not in the voice pool.');
    }
    await prisma.systemMeta.upsert({
      where: { key: VOICE_KEY },
      update: { value },
      create: { key: VOICE_KEY, value },
    });
  }
}
