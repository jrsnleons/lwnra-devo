/**
 * POST /api/admin/storage/delete   { keys: string[], force?: boolean }
 *
 * Without `force`, files a devotional or voice still uses are not deleted: the
 * response is 409 with what uses them, so the admin can confirm. With `force`
 * the files go and the rows pointing at them are cleared too.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { deleteObjects } from '@/lib/services/r2Storage';
import { clearReferences, findReferences } from '@/lib/services/r2References';
import { validateFileKey } from '@/lib/services/r2Keys';

const MAX_KEYS = 200;

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { keys?: unknown; force?: unknown } | null;
  const keys = body?.keys;
  if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_KEYS) {
    return NextResponse.json({ error: `Choose between 1 and ${MAX_KEYS} files.` }, { status: 400 });
  }
  for (const k of keys) {
    const bad = validateFileKey(k);
    if (bad) return NextResponse.json({ error: `${k}: ${bad}` }, { status: 400 });
  }
  const unique = [...new Set(keys as string[])];

  try {
    const refs = await findReferences(unique);
    if (refs.size > 0 && body?.force !== true) {
      return NextResponse.json(
        { error: 'Some of these files are in use.', code: 'IN_USE', references: Object.fromEntries(refs) },
        { status: 409 }
      );
    }
    await deleteObjects(unique);
    await clearReferences([...refs.keys()]);
    return NextResponse.json({ deleted: unique.length, cleared: refs.size });
  } catch (err) {
    console.error('Storage delete error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
