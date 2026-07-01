/**
 * POST /api/admin/audio/test-connection
 *
 * Verifies that the Cloudflare R2 bucket environment variables are correctly
 * configured and that the S3 API keys can successfully read the bucket.
 * Does not return any secrets or tokens to the frontend for security reasons.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getStorageStats } from '@/lib/services/r2Storage';

export async function POST(req: NextRequest) {
  try {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucketName = process.env.R2_BUCKET_NAME || 'lwnra-audio';
    const publicUrl = process.env.R2_PUBLIC_URL;

    const missing = [];
    if (!accountId) missing.push('R2_ACCOUNT_ID');
    if (!accessKeyId) missing.push('R2_ACCESS_KEY_ID');
    if (!secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY');
    if (!publicUrl) missing.push('R2_PUBLIC_URL');

    if (missing.length > 0) {
      return NextResponse.json({
        success: false,
        error: `Missing environment variable(s) on server: ${missing.join(', ')}`,
      });
    }

    // Try a simple operation (list files/get stats) to verify credentials.
    // If keys are invalid, AWS S3 Client will throw an error.
    await getStorageStats();

    return NextResponse.json({
      success: true,
      message: `Successfully connected to Cloudflare R2 bucket "${bucketName}".`,
    });
  } catch (err: any) {
    console.error('R2 connection test failed:', err);
    return NextResponse.json({
      success: false,
      error: err.message || 'Connection failed. Verify your R2 credentials in environment variables.',
    });
  }
}
