import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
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
    return NextResponse.json(await setMaintenance(body.on, body.message));
  } catch (err) {
    console.error('site-status', err);
    return NextResponse.json({ error: 'Could not save. Try again.' }, { status: 500 });
  }
}
