/**
 * The ElevenLabs text-to-speech models the admin can narrate with, and the
 * per-model differences the generator has to respect.
 *
 * Kept free of database and network code so it can be tested and imported by
 * the admin UI.
 */

export interface TtsModel {
  id: string;
  name: string;
  /** One line for the admin picker. */
  summary: string;
  /**
   * v3 and v4 take audio tags ([pause], [warmly]) and ignore SSML, and only
   * accept stability 0, 0.5 or 1. The older models take `<break>` tags.
   */
  tags: boolean;
}

export const TTS_MODELS: readonly TtsModel[] = [
  { id: 'eleven_v4', name: 'Eleven v4', summary: 'Newest and most expressive. The most natural reading voice.', tags: true },
  { id: 'eleven_v3', name: 'Eleven v3', summary: 'Expressive, the generation before v4.', tags: true },
  { id: 'eleven_multilingual_v2', name: 'Multilingual v2', summary: 'Steady and consistent. The long-standing standard.', tags: false },
  { id: 'eleven_turbo_v2_5', name: 'Turbo v2.5', summary: 'Quick, and uses fewer credits.', tags: false },
  { id: 'eleven_flash_v2_5', name: 'Flash v2.5', summary: 'Fastest and uses fewer credits, with a flatter delivery.', tags: false },
];

/** Used when nothing is chosen in the admin and no environment override is set. */
export const BUILT_IN_MODEL = 'eleven_v4';

export function findModel(id: string | null | undefined): TtsModel | undefined {
  return TTS_MODELS.find((m) => m.id === id);
}

export function modelName(id: string | null | undefined): string {
  return findModel(id)?.name ?? id ?? 'Unknown model';
}

/**
 * Turn a script written for the older models into one the given model reads
 * well. Scripts are stored with SSML breaks; v3 and v4 would ignore those, so
 * each becomes the nearest pause tag. Only the text sent to ElevenLabs changes:
 * sentence timing is matched against the spoken characters, not this text.
 */
export function prepareScript(text: string, modelId: string): string {
  if (!findModel(modelId)?.tags) return text;
  return text
    .replace(/<break\s+time="([\d.]+)s"\s*\/>/gi, (_, secs: string) => {
      const s = Number(secs);
      return s >= 1.5 ? ' [long pause] ' : s >= 0.8 ? ' [pause] ' : ' [short pause] ';
    })
    .replace(/<break\s[^>]*\/>/gi, ' [pause] ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Voice settings in the shape each model accepts. */
export function voiceSettings(modelId: string, stability: number, similarity: number) {
  if (findModel(modelId)?.tags) {
    // v3/v4 reject anything but these three stability steps.
    const steps = [0, 0.5, 1];
    const snapped = steps.reduce((best, s) => (Math.abs(s - stability) < Math.abs(best - stability) ? s : best));
    return { stability: snapped, similarity_boost: similarity };
  }
  return { stability, similarity_boost: similarity, style: 0.7 };
}
