/**
 * ElevenLabs TTS Service
 *
 * Wraps the ElevenLabs text-to-speech API with the "with-timestamps" endpoint
 * to get character-level alignment data for sentence-by-sentence sync.
 */

import { BUILT_IN_MODEL, prepareScript, voiceSettings } from './ttsModels';

const ELEVENLABS_BASE = 'https://api.elevenlabs.io/v1';
const FETCH_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1000;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TimestampedAudio {
  audioBuffer: Buffer;
  alignment: {
    characters: string[];
    character_start_times_seconds: number[];
    character_end_times_seconds: number[];
  };
  /** Total audio duration in seconds. */
  duration: number;
}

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

export interface TTSOptions {
  modelId?: string;
  stability?: number;
  similarity?: number;
  outputFormat?: string;
}

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getApiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    throw new Error(
      'ELEVENLABS_API_KEY is not set. Add it to your environment variables.'
    );
  }
  return key;
}

function getDefaultModel(): string {
  return process.env.ELEVENLABS_MODEL_ID || BUILT_IN_MODEL;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Strip SSML `<break ... />` tags from text, collapsing extra whitespace.
 */
export function stripSSML(text: string): string {
  return text
    .replace(/<break\s[^>]*\/>/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isRetryable(status: number): boolean {
  return status === 429 || status >= 500;
}

// ---------------------------------------------------------------------------
// Core TTS
// ---------------------------------------------------------------------------

/**
 * Generate speech audio with character-level timestamp alignment.
 *
 * Uses the ElevenLabs `/with-timestamps` endpoint which returns both the audio
 * and alignment data in a single call.
 */
export async function generateWithTimestamps(
  text: string,
  voiceId: string,
  options?: TTSOptions
): Promise<TimestampedAudio> {
  const apiKey = getApiKey();
  const modelId = options?.modelId ?? getDefaultModel();
  const stability = options?.stability ?? 0.45;
  const similarity = options?.similarity ?? 0.75;
  const outputFormat = options?.outputFormat ?? 'mp3_44100_128';

  const url = `${ELEVENLABS_BASE}/text-to-speech/${voiceId}/with-timestamps`;
  const body = JSON.stringify({
    text: prepareScript(text, modelId),
    model_id: modelId,
    voice_settings: voiceSettings(modelId, stability, similarity),
    output_format: outputFormat,
  });

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
      console.log(`ElevenLabs TTS retry attempt ${attempt}/${MAX_RETRIES}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '(no body)');

        if (isRetryable(response.status) && attempt < MAX_RETRIES) {
          lastError = new Error(
            `ElevenLabs API ${response.status}: ${errBody}`
          );
          continue;
        }

        throw new Error(
          `ElevenLabs API error ${response.status}: ${errBody}`
        );
      }

      const data = await response.json();

      const audioBuffer = Buffer.from(data.audio_base64, 'base64');

      const alignment = data.alignment || data.normalized_alignment;
      if (!alignment) {
        throw new Error(
          'ElevenLabs response missing alignment data. Check that the model supports timestamps.'
        );
      }

      const endTimes = alignment.character_end_times_seconds;
      const duration =
        endTimes && endTimes.length > 0
          ? endTimes[endTimes.length - 1]
          : 0;

      return {
        audioBuffer,
        alignment: {
          characters: alignment.characters || [],
          character_start_times_seconds:
            alignment.character_start_times_seconds || [],
          character_end_times_seconds:
            alignment.character_end_times_seconds || [],
        },
        duration,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = new Error(
          `ElevenLabs TTS request timed out after ${FETCH_TIMEOUT_MS}ms`
        );
        if (attempt < MAX_RETRIES) continue;
        throw lastError;
      }

      if (err instanceof TypeError && attempt < MAX_RETRIES) {
        lastError = err;
        continue;
      }

      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('ElevenLabs TTS failed after retries');
}

// ---------------------------------------------------------------------------
// Timestamp mapping — character-level to sentence-level
// ---------------------------------------------------------------------------

/**
 * Map pre-split sentences to their start/end timestamps using the character-level
 * alignment data from ElevenLabs.
 *
 * @param sentences - Array of clean sentence strings (no SSML tags).
 * @param fullText  - The original script text sent to ElevenLabs (with SSML).
 * @param alignment - Character-level alignment from ElevenLabs response.
 */
function extractWords(
  alignStart: number,
  alignEnd: number,
  alignment: TimestampedAudio['alignment']
): WordTimestamp[] {
  const words: WordTimestamp[] = [];
  const chars = alignment.characters;
  const startTimes = alignment.character_start_times_seconds;
  const endTimes = alignment.character_end_times_seconds;

  let currentWordChars: string[] = [];
  let currentStart = 0;
  let currentEnd = 0;

  for (let i = alignStart; i <= alignEnd; i++) {
    const char = chars[i];
    // Treat alphanumeric characters, apostrophes, and hyphens as word components
    const isWordChar = /[a-zA-Z0-9'\u2019-]/.test(char);

    if (isWordChar) {
      if (currentWordChars.length === 0) {
        currentStart = startTimes[i] ?? 0;
      }
      currentWordChars.push(char);
      currentEnd = endTimes[i] ?? startTimes[i] ?? 0;
    } else {
      if (currentWordChars.length > 0) {
        words.push({
          word: currentWordChars.join(''),
          startTime: currentStart,
          endTime: currentEnd,
        });
        currentWordChars = [];
      }
    }
  }

  // Add the last word if exists
  if (currentWordChars.length > 0) {
    words.push({
      word: currentWordChars.join(''),
      startTime: currentStart,
      endTime: currentEnd,
    });
  }

  return words;
}

export function mapToSentences(
  sentences: string[],
  fullText: string,
  alignment: TimestampedAudio['alignment']
): SentenceTimestamp[] {
  if (sentences.length === 0) return [];

  const spokenText = alignment.characters.join('');
  const startTimes = alignment.character_start_times_seconds;
  const endTimes = alignment.character_end_times_seconds;
  const alignLen = startTimes.length;

  const result: SentenceTimestamp[] = [];
  let searchFrom = 0;

  for (const sentence of sentences) {
    let sentenceIdx = spokenText.indexOf(sentence, searchFrom);

    // Fallback 1: case-insensitive search
    if (sentenceIdx === -1) {
      sentenceIdx = spokenText
        .toLowerCase()
        .indexOf(sentence.toLowerCase(), searchFrom);
    }

    // Fallback 2: fuzzy alphanumeric prefix match (ignores minor punctuation/spacing shifts)
    if (sentenceIdx === -1) {
      const cleanPrefix = sentence.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 15);
      if (cleanPrefix.length > 5) {
        for (let i = searchFrom; i < alignLen; i++) {
          const windowText = spokenText.slice(i, i + sentence.length * 2);
          const cleanWindow = windowText.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
          if (cleanWindow.startsWith(cleanPrefix)) {
            sentenceIdx = i;
            break;
          }
        }
      }
    }

    if (sentenceIdx === -1) {
      // Cannot find sentence — estimate from previous
      const prev = result[result.length - 1];
      const start = prev ? prev.endTime : 0;
      result.push({ text: sentence, startTime: start, endTime: start + 2 });
      continue;
    }

    const alignStart = sentenceIdx;
    const alignEnd = Math.min(
      sentenceIdx + sentence.length - 1,
      alignLen - 1
    );

    const words = extractWords(alignStart, alignEnd, alignment);

    result.push({
      text: sentence,
      startTime: startTimes[alignStart] ?? 0,
      endTime: endTimes[alignEnd] ?? startTimes[alignStart] ?? 0,
      words,
    });

    searchFrom = sentenceIdx + sentence.length;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Voice management helpers
// ---------------------------------------------------------------------------

/**
 * List available voices from the ElevenLabs account.
 */
export async function getAvailableVoices(): Promise<
  { voice_id: string; name: string }[]
> {
  const apiKey = getApiKey();

  const response = await fetch(`${ELEVENLABS_BASE}/voices`, {
    headers: { 'xi-api-key': apiKey },
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs voices API error ${response.status}`);
  }

  const data = await response.json();
  return (data.voices || []).map((v: ElevenLabsVoice) => ({
    voice_id: v.voice_id,
    name: v.name,
  }));
}

/**
 * Check whether a voice ID is valid and accessible on the current account.
 */
export async function validateVoiceId(voiceId: string): Promise<boolean> {
  const apiKey = getApiKey();

  try {
    const response = await fetch(`${ELEVENLABS_BASE}/voices/${voiceId}`, {
      headers: { 'xi-api-key': apiKey },
    });
    return response.ok;
  } catch {
    return false;
  }
}
