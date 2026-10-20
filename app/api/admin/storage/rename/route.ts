/**
 * POST /api/admin/storage/rename   { from, to }
 *
 * Files a devotional or voice uses can't be renamed: their stored links would
 * break. Replace the contents instead (upload with the same name).
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { moveObject, objectExists } from '@/lib/services/r2Storage';
import { findReferences } from '@/lib/services/r2References';
import { validateFileKey } from '@/lib/services/r2Keys';

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { from?: unknown; to?: unknown } | null;
  const fromError = validateFileKey(body?.from);
  if (fromError) return NextResponse.json({ error: fromError }, { status: 400 });
  const toError = validateFileKey(body?.to);
  if (toError) return NextResponse.json({ error: toError }, { status: 400 });
  const from = body!.from as string;
  const to = body!.to as string;
  if (from === to) return NextResponse.json({ error: 'That is already the name.' }, { status: 400 });

  try {
    const used = (await findReferences([from])).get(from);
    if (used?.length) {
      return NextResponse.json(
        { error: 'This file is in use, so renaming it would break the narration. Upload a replacement with the same name instead.', code: 'IN_USE', references: used },
        { status: 409 }
      );
    }
    if (!(await objectExists(from))) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    if (await objectExists(to)) return NextResponse.json({ error: 'A file with that name already exists.', code: 'EXISTS' }, { status: 409 });
    await moveObject(from, to);
    return NextResponse.json({ from, to });
  } catch (err) {
    console.error('Storage rename error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
