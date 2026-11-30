import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { SITE_STATUS_TAG } from '@/lib/readerPause';
import { getMaintenance, MAX_MESSAGE, setMaintenance } from '@/lib/services/siteStatus';

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return NextResponse.json(await getMaintenance(true));
}

/** Body: { on: boolean, message?: string } */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  if (!body || typeof body.on !== 'boolean') {
    return NextResponse.json({ error: 'Say whether the site should be paused.' }, { status: 400 });
  }
  if (body.message !== undefined && (typeof body.message !== 'string' || body.message.length > MAX_MESSAGE)) {
    return NextResponse.json({ error: `The message can be up to ${MAX_MESSAGE} characters.` }, { status: 400 });
  }
  if (!body.on && (await getMaintenance(true)).forced) {
    return NextResponse.json(
      { error: 'The site is held down by the MAINTENANCE_MODE setting in Vercel. Remove it there and redeploy.' },
      { status: 409 },
    );
  }
  try {
    const result = await setMaintenance(body.on, body.message);
    // The reader pages are pre-built: expire the cached pause and the pages so the
    // next visit rebuilds them with the new state.
    revalidateTag(SITE_STATUS_TAG, { expire: 0 });
    revalidatePath('/', 'layout');
    return NextResponse.json(result);
  } catch (err) {
    console.error('site-status', err);
    return NextResponse.json({ error: 'Could not save. Try again.' }, { status: 500 });
  }
}
