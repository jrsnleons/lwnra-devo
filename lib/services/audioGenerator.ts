/**
 * Audio Generator Orchestrator
 *
 * Coordinates the full audio generation pipeline for a devotional:
 * 1. Pick a random voice from the pool
 * 2. Build section scripts (or use admin overrides)
 * 3. For OUTRO: reuse cached audio if available, or generate + cache
 * 4. For all other sections: call ElevenLabs with-timestamps, upload to R2
 * 5. Save metadata + sentence timestamps to DB
 * 6. Log generation results for the credits tracker
 */

import { prisma } from '../db';
import { buildAudioSections, OUTRO_TEXT, type SectionName, SECTION_ORDER } from './audioScriptBuilder';
import { generateWithTimestamps, mapToSentences, stripSSML } from './elevenlabs';
import { uploadAudio, deleteDevotionalAudio } from './r2Storage';
import { pickRandomVoice, getOutroCache, cacheOutro, getVoiceByElevenLabsId } from './voicePool';
import { getNarrationDefaults } from './narrationSettings';
import { modelName } from './ttsModels';
import { apiKeyLabel, ensureUsageColumns } from './audioUsage';
import { sendDiscordAlert, DISCORD_RED, DISCORD_GREEN } from './discord';
import type { SentenceTimestamp } from './elevenlabs';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GenerationResult {
  devotionalId: string;
  voiceId: string;
  voiceName: string;
  sections: SectionResult[];
  totalCharacters: number;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
}

export interface SectionResult {
  section: SectionName;
  status: 'READY' | 'FAILED' | 'CACHED';
  characters: number;
  duration: number;
  error?: string;
}

// ---------------------------------------------------------------------------
// Main orchestrator
// ---------------------------------------------------------------------------

/**
 * Generate audio for all sections of a devotional.
 *
 * @param devotionalId - The devotional DB ID.
 * @param options - Optional overrides for voice or specific sections.
 */
export async function generateDevotionalAudio(
  devotionalId: string,
  options?: {
    voiceId?: string; // Force a specific voice instead of the default
    modelId?: string; // Force a specific ElevenLabs model instead of the default
    sections?: SectionName[]; // Only generate specific sections
  }
): Promise<GenerationResult> {
  // 1. Fetch devotional
  const devotional = await prisma.devotional.findUnique({
    where: { id: devotionalId },
  });

  if (!devotional) {
    throw new Error(`Devotional ${devotionalId} not found`);
  }

  // Load ESV translation verses since devotional.verses is empty by default
  const esvVerse = await prisma.scriptureVerse.findUnique({
    where: {
      devotionalId_translation: {
        devotionalId,
        translation: 'ESV',
      },
    },
  });
  if (esvVerse && esvVerse.verseText) {
    devotional.verses = esvVerse.verseText.split('\n').filter(Boolean);
  }

  // 2. Pick voice and model: what this run asked for, else the admin's
  // defaults, else a random active voice from the pool.
  const defaults = await getNarrationDefaults();
  let voice;
  if (options?.voiceId) {
    voice = await getVoiceByElevenLabsId(options.voiceId);
    if (!voice) throw new Error(`Voice ${options.voiceId} not found in pool`);
  } else {
    const preferred = defaults.voiceId ? await getVoiceByElevenLabsId(defaults.voiceId) : null;
    voice = preferred?.isActive ? preferred : await pickRandomVoice();
  }
  const modelId = options?.modelId || defaults.modelId;

  // 3. Set devotional status
  await prisma.devotional.update({
    where: { id: devotionalId },
    data: { audioStatus: 'GENERATING', audioVoiceId: voice.voiceId },
  });

  // 4. Build scripts
  const scriptOverrides = devotional.scriptOverrides as Record<string, string> | null;
  const allSections = buildAudioSections(devotional, scriptOverrides);

  // Filter to requested sections if specified
  const sectionsToGenerate = options?.sections
    ? allSections.filter((s) => options.sections!.includes(s.section))
    : allSections;

  const results: SectionResult[] = [];
  let totalCharacters = 0;

  // 5. Generate each section
  for (const audioSection of sectionsToGenerate) {
    const { section, sectionIndex, scriptText, sentences } = audioSection;

    try {
      // Update section status
      await prisma.devotionalAudio.upsert({
        where: {
          devotionalId_section: { devotionalId, section },
        },
        update: { status: 'GENERATING', errorMessage: null },
        create: {
          devotionalId,
          section,
          sectionIndex,
          scriptText,
          audioUrl: '',
          audioDuration: 0,
          voiceId: voice.voiceId,
          modelId,
          sentences: [],
          status: 'GENERATING',
        },
      });

      // Check OUTRO cache
      if (section === 'OUTRO') {
        const cache = await getOutroCache(voice.voiceId, modelId);
        if (cache) {
          // Reuse cached OUTRO — no ElevenLabs call, no credits spent!
          await prisma.devotionalAudio.update({
            where: { devotionalId_section: { devotionalId, section } },
            data: {
              scriptText: OUTRO_TEXT,
              audioUrl: cache.audioUrl,
              audioDuration: cache.duration,
              voiceId: voice.voiceId,
              modelId,
              sentences: JSON.parse(JSON.stringify(cache.sentences)),
              status: 'READY',
              generatedAt: new Date(),
            },
          });

          results.push({
            section,
            status: 'CACHED',
            characters: 0,
            duration: cache.duration,
          });

          console.log(`Audio: OUTRO reused from cache for voice "${voice.name}"`);
          continue;
        }
      }

      // Generate audio with timestamps
      const charCount = stripSSML(scriptText).length;
      totalCharacters += charCount;

      console.log(`Audio: Generating ${section} (${charCount} chars) with voice "${voice.name}"`);

      const ttsResult = await generateWithTimestamps(
        scriptText,
        voice.voiceId,
        { modelId }
      );

      // Map character-level timestamps to sentence-level
      const sentenceTimestamps: SentenceTimestamp[] = mapToSentences(
        sentences,
        scriptText,
        ttsResult.alignment
      );

      // Upload to R2
      const audioUrl = await uploadAudio(
        devotionalId,
        section,
        ttsResult.audioBuffer
      );

      // Save to DB
      await prisma.devotionalAudio.update({
        where: { devotionalId_section: { devotionalId, section } },
        data: {
          scriptText,
          audioUrl,
          audioDuration: ttsResult.duration,
          voiceId: voice.voiceId,
          modelId,
          sentences: JSON.parse(JSON.stringify(sentenceTimestamps)),
          status: 'READY',
          generatedAt: new Date(),
          errorMessage: null,
        },
      });

      // Cache OUTRO for this voice if it was freshly generated
      if (section === 'OUTRO') {
        await cacheOutro(
          voice.voiceId,
          modelId,
          audioUrl,
          ttsResult.duration,
          sentenceTimestamps
        );
      }

      results.push({
        section,
        status: 'READY',
        characters: charCount,
        duration: ttsResult.duration,
      });

      console.log(`Audio: ${section} done — ${ttsResult.duration.toFixed(1)}s`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error(`Audio: ${section} FAILED — ${errorMsg}`);

      // Update DB with failure
      await prisma.devotionalAudio
        .update({
          where: { devotionalId_section: { devotionalId, section } },
          data: {
            status: 'FAILED',
            errorMessage: errorMsg,
          },
        })
        .catch(() => {}); // Don't let a DB error mask the original error

      results.push({
        section,
        status: 'FAILED',
        characters: stripSSML(scriptText).length,
        duration: 0,
        error: errorMsg,
      });
    }
  }

  // 6. Determine overall status
  const readyCount = results.filter((r) => r.status === 'READY' || r.status === 'CACHED').length;
  const failedCount = results.filter((r) => r.status === 'FAILED').length;
  const totalSections = SECTION_ORDER.length;

  let overallStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED';

  if (failedCount === 0 && readyCount === totalSections) {
    overallStatus = 'SUCCESS';
  } else if (readyCount > 0) {
    overallStatus = 'PARTIAL';
  } else {
    overallStatus = 'FAILED';
  }

  // Update devotional status
  const audioStatusMap = {
    SUCCESS: 'READY',
    PARTIAL: 'PARTIAL',
    FAILED: 'FAILED',
  } as const;

  await prisma.devotional.update({
    where: { id: devotionalId },
    data: { audioStatus: audioStatusMap[overallStatus] },
  });

  // 7. Log generation
  await ensureUsageColumns()
    .then(() =>
      prisma.audioGenerationLog.create({
        data: {
          devotionalId,
          voiceId: voice.voiceId,
          voiceName: voice.name,
          status: overallStatus === 'SUCCESS' ? 'SUCCESS' : 'FAILED',
          charactersUsed: totalCharacters,
          modelId,
          apiKeyLabel: apiKeyLabel(),
          durationSeconds: results.reduce((sum, r) => sum + r.duration, 0),
          errorMessage:
            failedCount > 0
              ? results
                  .filter((r) => r.status === 'FAILED')
                  .map((r) => `${r.section}: ${r.error}`)
                  .join('; ')
              : null,
        },
      })
    )
    .catch((err: unknown) => console.error('Failed to log audio generation:', err));

  // 8. Discord alert on failure
  if (failedCount > 0) {
    const failedSections = results
      .filter((r) => r.status === 'FAILED')
      .map((r) => r.section)
      .join(', ');

    await sendDiscordAlert({
      title: '🔇 Audio Generation Failed',
      description:
        `**Devotional:** ${devotional.title}\n` +
        `**Voice:** ${voice.name} · ${modelName(modelId)}\n` +
        `**Failed sections:** ${failedSections}\n` +
        `**Successful:** ${readyCount}/${totalSections}`,
      color: failedCount === totalSections ? DISCORD_RED : DISCORD_RED,
    });
  } else {
    console.log(
      `Audio: All ${readyCount} sections generated for "${devotional.title}" ` +
        `(${totalCharacters} chars, voice: ${voice.name})`
    );
  }

  return {
    devotionalId,
    voiceId: voice.voiceId,
    voiceName: voice.name,
    sections: results,
    totalCharacters,
    status: overallStatus,
  };
}

// ---------------------------------------------------------------------------
// Single section re-generation
// ---------------------------------------------------------------------------

/**
 * Re-generate a single section's audio. Used when the admin wants to fix
 * one section that sounds bad without re-doing the entire devotional.
 */
export async function regenerateSection(
  devotionalId: string,
  section: SectionName,
  options?: {
    voiceId?: string;
    modelId?: string;
    customScript?: string;
  }
): Promise<SectionResult> {
  const devotional = await prisma.devotional.findUnique({
    where: { id: devotionalId },
  });

  if (!devotional) {
    throw new Error(`Devotional ${devotionalId} not found`);
  }

  // Load ESV translation verses since devotional.verses is empty by default
  const esvVerse = await prisma.scriptureVerse.findUnique({
    where: {
      devotionalId_translation: {
        devotionalId,
        translation: 'ESV',
      },
    },
  });
  if (esvVerse && esvVerse.verseText) {
    devotional.verses = esvVerse.verseText.split('\n').filter(Boolean);
  }

  // Use the existing voice or a specified override
  const voiceId = options?.voiceId || devotional.audioVoiceId;
  if (!voiceId) {
    throw new Error('No voice ID available. Generate audio first or specify a voice.');
  }

  // Build the script for this section (or use custom override)
  const scriptOverrides = devotional.scriptOverrides as Record<string, string> | null;
  const effectiveOverrides = { ...scriptOverrides };
  if (options?.customScript) {
    effectiveOverrides[section] = options.customScript;
  }

  const allSections = buildAudioSections(devotional, effectiveOverrides);
  const audioSection = allSections.find((s) => s.section === section);

  if (!audioSection) {
    throw new Error(`Section ${section} not found`);
  }

  // Generate using the full orchestrator for just this section
  // Keep the part in the same model as the rest of the narration unless asked
  // otherwise, so one devotional doesn't switch voices' character midway.
  const sibling = await prisma.devotionalAudio.findFirst({
    where: { devotionalId, status: 'READY', section: { not: section } },
    select: { modelId: true },
  });
  const result = await generateDevotionalAudio(devotionalId, {
    voiceId,
    modelId: options?.modelId || sibling?.modelId || undefined,
    sections: [section],
  });

  return result.sections[0];
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

/**
 * Delete all audio for a devotional (R2 files + DB records).
 */
export async function deleteAllAudio(devotionalId: string): Promise<void> {
  // Delete R2 files
  await deleteDevotionalAudio(devotionalId);

  // Delete DB records
  await prisma.devotionalAudio.deleteMany({
    where: { devotionalId },
  });

  // Reset devotional status
  await prisma.devotional.update({
    where: { id: devotionalId },
    data: {
      audioStatus: null,
      audioVoiceId: null,
    },
  });

  console.log(`Audio: Deleted all audio for devotional ${devotionalId}`);
}
