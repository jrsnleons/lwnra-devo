/**
 * POST /api/admin/storage/upload   (multipart/form-data)
 *   file       the file to store
 *   folder     destination folder, "" or "audio/" (optional)
 *   name       file name to store it under (optional, defaults to the upload's name)
 *   overwrite  "1" to replace an existing file of that name
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { objectExists, putObject } from '@/lib/services/r2Storage';
import { MAX_UPLOAD_BYTES, contentTypeFor, validateFileKey, validateFolder } from '@/lib/services/r2Keys';
import { findReferences } from '@/lib/services/r2References';

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Send the file as form data.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a file to upload.' }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: 'That file is empty.' }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB here.` }, { status: 413 });
  }

  const folder = String(form.get('folder') ?? '');
  const folderError = validateFolder(folder);
  if (folderError) return NextResponse.json({ error: folderError }, { status: 400 });

  const name = String(form.get('name') || file.name);
  const key = `${folder}${name}`;
  const keyError = validateFileKey(key);
  if (keyError) return NextResponse.json({ error: keyError }, { status: 400 });

  try {
    const overwrite = form.get('overwrite') === '1';
    if (!overwrite && (await objectExists(key))) {
      return NextResponse.json({ error: `“${name}” already exists in this folder.`, code: 'EXISTS' }, { status: 409 });
    }
    await putObject(key, Buffer.from(await file.arrayBuffer()), contentTypeFor(key));
    const refs = overwrite ? (await findReferences([key])).get(key) ?? [] : [];
    return NextResponse.json({ key, replaced: overwrite, usedBy: refs });
  } catch (err) {
    console.error('Storage upload error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
