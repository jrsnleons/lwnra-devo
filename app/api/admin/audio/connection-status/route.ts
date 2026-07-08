/**
 * GET /api/admin/audio/connection-status
 *
 * Checks connections to R2 and ElevenLabs, and retrieves real-time ElevenLabs
 * subscription usage metrics (actual limit and count) directly from ElevenLabs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getStorageStats } from '@/lib/services/r2Storage';

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  let r2Status = { connected: false, error: 'Not checked', bucketName: '', totalSizeBytes: 0, fileCount: 0, usagePct: 0 };
  let elStatus = { connected: false, error: 'Not checked', characterCount: 0, characterLimit: 10000, usagePct: 0, tier: 'free' };

  // 1. Check Cloudflare R2
  try {
    const bucketName = process.env.R2_BUCKET_NAME || 'lwnra-audio';
    const stats = await getStorageStats();
    r2Status = {
      connected: true,
      error: '',
      bucketName,
      totalSizeBytes: stats.totalSizeBytes,
      fileCount: stats.fileCount,
      usagePct: stats.usagePct,
    };
  } catch (err: any) {
    r2Status.error = err.message || 'Connection failed';
  }

  // 2. Check ElevenLabs
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      elStatus.error = 'ELEVENLABS_API_KEY environment variable is not configured';
    } else {
      const res = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
        headers: { 'xi-api-key': apiKey },
        next: { revalidate: 60 }, // Cache for 1 minute
      });

      if (res.ok) {
        const data = await res.json();
        const characterCount = data.character_count ?? 0;
        const characterLimit = data.character_limit ?? 10000;
        const usagePct = characterLimit > 0 ? (characterCount / characterLimit) * 100 : 0;
        
        elStatus = {
          connected: true,
          error: '',
          characterCount,
          characterLimit,
          usagePct: Math.min(usagePct, 100),
          tier: data.tier || 'free',
        };
      } else {
        const errorData = await res.json().catch(() => ({}));
        elStatus.error = errorData?.detail?.message || `ElevenLabs API returned HTTP ${res.status}`;
      }
    }
  } catch (err: any) {
    elStatus.error = err.message || 'Connection failed';
  }

  return NextResponse.json({
    r2: r2Status,
    elevenlabs: elStatus,
  });
}
