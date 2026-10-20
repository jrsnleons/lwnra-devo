/**
 * GET /api/admin/storage/unused — files in the bucket that no devotional or
 * voice points at. Files written in the last few minutes are left out: narration
 * is uploaded just before its row is saved.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { listFiles } from '@/lib/services/r2Storage';
import { findUnusedKeys } from '@/lib/services/r2References';
import { kindOf, validateFileKey } from '@/lib/services/r2Keys';

const RECENT_MS = 15 * 60 * 1000;

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const all = await listFiles();
    const cutoff = Date.now() - RECENT_MS;
    const settled = all.filter(f => !validateFileKey(f.key) && !(f.lastModified && f.lastModified.getTime() > cutoff));
    const unused = new Set(await findUnusedKeys(settled.map(f => f.key)));
    const files = settled
      .filter(f => unused.has(f.key))
      .map(f => ({ key: f.key, sizeBytes: f.sizeBytes, lastModified: f.lastModified, kind: kindOf(f.key), references: [] }));
    return NextResponse.json({
      scanned: all.length,
      files,
      totalBytes: files.reduce((n, f) => n + f.sizeBytes, 0),
    });
  } catch (err) {
    console.error('Storage unused scan error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
