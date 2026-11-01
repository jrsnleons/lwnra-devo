import { NextRequest, NextResponse } from 'next/server';
import { neonAlertMessage } from '@/lib/admin/neonUsage';
import { getNeonUsage, neonUsageConfigured } from '@/lib/services/neonUsage';
import { DISCORD_AMBER, DISCORD_RED, sendDiscordAlert } from '@/lib/services/discord';

export const dynamic = 'force-dynamic';

/** Daily check: tells Discord when the database is using up its monthly compute allowance. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('Neon usage cron invoked but CRON_SECRET is not set.');
    return NextResponse.json({ success: false, error: 'Server not configured' }, { status: 500 });
  }
  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!neonUsageConfigured()) {
    return NextResponse.json({ success: true, skipped: 'NEON_API_KEY / NEON_PROJECT_ID not set' });
  }

  try {
    const usage = await getNeonUsage();
    const alert = neonAlertMessage(usage);
    if (alert) {
      await sendDiscordAlert({ title: alert.title, description: alert.description, color: alert.critical ? DISCORD_RED : DISCORD_AMBER });
    }
    return NextResponse.json({ success: true, level: usage.level, percent: usage.percent, alerted: !!alert });
  } catch (err) {
    console.error('neon-usage', err);
    await sendDiscordAlert({
      title: 'Could not read Neon usage',
      description: `The daily compute check failed (${err instanceof Error ? err.message : 'unknown error'}), so the database could run out of hours unnoticed. Check the NEON_API_KEY setting in Vercel.`,
      color: DISCORD_AMBER,
    });
    return NextResponse.json({ success: false, error: 'Could not read Neon usage' }, { status: 502 });
  }
}
