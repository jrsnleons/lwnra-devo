/**
 * GET /api/admin/storage?prefix=audio/   — one folder level of the bucket, with
 * the devotional rows that use each file.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { listFolder } from '@/lib/services/r2Storage';
import { findReferences } from '@/lib/services/r2References';
import { kindOf, validateFolder } from '@/lib/services/r2Keys';

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const prefix = req.nextUrl.searchParams.get('prefix') ?? '';
  const invalid = validateFolder(prefix);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

  try {
    const listing = await listFolder(prefix);
    const refs = await findReferences(listing.files.map(f => f.key));
    return NextResponse.json({
      prefix,
      folders: listing.folders,
      files: listing.files.map(f => ({
        key: f.key,
        sizeBytes: f.sizeBytes,
        lastModified: f.lastModified,
        kind: kindOf(f.key),
        references: refs.get(f.key) ?? [],
      })),
    });
  } catch (err) {
    console.error('Storage list error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
