/**
 * Cloudflare R2 Storage Service
 *
 * Handles audio file upload, deletion, listing, and storage stats using the
 * S3-compatible API. R2 gives 10 GB free with zero egress fees.
 */

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface R2FileInfo {
  key: string;
  sizeBytes: number;
  lastModified: Date | undefined;
}

// 10 GB free tier limit
const FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Client (lazy-initialized)
// ---------------------------------------------------------------------------

let _r2: S3Client | null = null;

function getR2Client(): S3Client {
  if (!_r2) {
    const accountId = process.env.R2_ACCOUNT_ID;
    if (!accountId) throw new Error('R2_ACCOUNT_ID is not set');

    _r2 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return _r2;
}

function getBucket(): string {
  return process.env.R2_BUCKET_NAME || 'lwnra-audio';
}

function getPublicUrl(): string {
  return process.env.R2_PUBLIC_URL || '';
}

/** Build the object key for a devotional section audio file. */
function audioKey(devotionalId: string, section: string): string {
  return `audio/${devotionalId}/${section}.mp3`;
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

/**
 * Upload an audio file to R2.
 *
 * @returns The public URL to the uploaded file.
 */
export async function uploadAudio(
  devotionalId: string,
  section: string,
  audioBuffer: Buffer,
  contentType = 'audio/mpeg'
): Promise<string> {
  const key = audioKey(devotionalId, section);
  const client = getR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: audioBuffer,
      ContentType: contentType,
    })
  );

  const publicUrl = `${getPublicUrl().replace(/\/$/, '')}/${key}`;
  console.log(`R2: Uploaded ${key} (${(audioBuffer.length / 1024).toFixed(1)} KB)`);
  return publicUrl;
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

/**
 * Delete a single section's audio file from R2.
 */
export async function deleteAudio(
  devotionalId: string,
  section: string
): Promise<void> {
  const key = audioKey(devotionalId, section);
  const client = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: getBucket(),
      Key: key,
    })
  );

  console.log(`R2: Deleted ${key}`);
}

/**
 * Delete ALL audio files for a devotional (all sections).
 */
export async function deleteDevotionalAudio(
  devotionalId: string
): Promise<void> {
  const prefix = `audio/${devotionalId}/`;
  const client = getR2Client();
  const bucket = getBucket();

  const listResult = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
    })
  );

  const objects = listResult.Contents;
  if (!objects || objects.length === 0) {
    console.log(`R2: No files found for devotional ${devotionalId}`);
    return;
  }

  await client.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: {
        Objects: objects.map((obj) => ({ Key: obj.Key! })),
      },
    })
  );

  console.log(`R2: Deleted ${objects.length} files for devotional ${devotionalId}`);
}

/**
 * Bulk delete audio for multiple devotionals.
 */
export async function bulkDelete(
  devotionalIds: string[]
): Promise<{ deleted: number; errors: string[] }> {
  let deleted = 0;
  const errors: string[] = [];

  for (const id of devotionalIds) {
    try {
      await deleteDevotionalAudio(id);
      deleted++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${id}: ${msg}`);
      console.error(`R2: Failed to delete audio for ${id}: ${msg}`);
    }
  }

  return { deleted, errors };
}

// ---------------------------------------------------------------------------
// List & Stats
// ---------------------------------------------------------------------------

/**
 * List files in the R2 bucket, optionally filtered by prefix.
 * Handles pagination automatically.
 */
export async function listFiles(prefix?: string): Promise<R2FileInfo[]> {
  const client = getR2Client();
  const bucket = getBucket();
  const files: R2FileInfo[] = [];

  let continuationToken: string | undefined;

  do {
    const result = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );

    if (result.Contents) {
      for (const obj of result.Contents) {
        files.push({
          key: obj.Key || '',
          sizeBytes: obj.Size || 0,
          lastModified: obj.LastModified,
        });
      }
    }

    continuationToken = result.IsTruncated
      ? result.NextContinuationToken
      : undefined;
  } while (continuationToken);

  return files;
}

/**
 * Get aggregate storage stats for the R2 bucket.
 */
export async function getStorageStats(): Promise<{
  totalSizeBytes: number;
  fileCount: number;
  /** Usage as a percentage of the 10 GB free tier. */
  usagePct: number;
}> {
  const files = await listFiles();

  const totalSizeBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  return {
    totalSizeBytes,
    fileCount: files.length,
    usagePct: (totalSizeBytes / FREE_TIER_BYTES) * 100,
  };
}
