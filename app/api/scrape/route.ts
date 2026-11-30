import { NextRequest, NextResponse } from 'next/server';
import { after } from 'next/server';
import { parseDevotionalFeed } from '@/lib/parsers/devotional';
import { DevotionalService } from '@/lib/services/devotionalService';
import { fetchAndCacheScripture, isScriptureFetchEmpty } from '@/lib/services/bibleService';
import { sendDiscordAlert, DISCORD_RED, DISCORD_AMBER } from '@/lib/services/discord';
import { verifyAdminToken } from '@/lib/auth';
import { runRetention } from '@/lib/services/retention';
import { runHealthAlerts } from '@/lib/analytics/healthAlerts';
import { prisma } from '@/lib/db';
import { revalidatePath, revalidateTag } from 'next/cache';
import { DEVOTIONALS_TAG } from '@/lib/queries';
import { generateDevotionalAudio } from '@/lib/services/audioGenerator';

const GRAPH_API_URL = 'https://graph.facebook.com/v25.0';
const PAGE_ID = '164421594332429';

async function fetchWithRetry(url: string, options?: RequestInit, retries = 3, delay = 1000): Promise<Response> {
  try {
    const res = await fetch(url, options);
    if (!res.ok && retries > 0) {
      if (res.status === 429 || res.status >= 500) {
        console.warn(`Fetch failed with status ${res.status}. Retrying in ${delay}ms... (${retries} retries left)`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return fetchWithRetry(url, options, retries - 1, delay * 2);
      }
    }
    return res;
  } catch (err) {
    if (retries > 0) {
      console.warn(`Fetch failed with error: ${(err as Error).message}. Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(url, options, retries - 1, delay * 2);
    }
    throw err;
  }
}

async function runScraperPipeline() {
  let token = process.env.FB_ACCESS_TOKEN;
  try {
    const dbTokenRecord = await prisma.systemMeta.findUnique({ where: { key: 'FB_ACCESS_TOKEN' } });
    if (dbTokenRecord?.value) {
      token = dbTokenRecord.value;
    }
  } catch (_) {}

  if (!token) {
    return NextResponse.json({ success: false, error: "Missing Facebook access token" }, { status: 500 });
  }

  // Check if a devotional already exists for today in Manila timezone (manually created or previously synced).
  // If so, skip scraping Facebook to avoid duplicate posts and unnecessary API usage.
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const manilaDateStr = formatter.format(new Date());
    const todayStart = new Date(`${manilaDateStr}T00:00:00+08:00`);
    const todayEnd = new Date(`${manilaDateStr}T23:59:59.999+08:00`);

    const todayDevotional = await prisma.devotional.findFirst({
      where: { createdTime: { gte: todayStart, lte: todayEnd } },
      select: { id: true },
    });
    if (todayDevotional) {
      await DevotionalService.logCronExecution('SUCCESS', 0);
      revalidatePath('/');
    revalidateTag(DEVOTIONALS_TAG, {});
      return NextResponse.json({
        success: true,
        message: `Skipped Facebook scrape — devotional for today (Manila date: ${manilaDateStr}) already exists (id: ${todayDevotional.id}).`,
        skipped: true,
      });
    }
  } catch (checkErr) {
    // Non-fatal: if the check fails, continue with full scrape
    console.warn('Could not check for today devotional, proceeding with scrape:', checkErr);
  }

  try {
    const queryParams = new URLSearchParams({
      limit: '5',
      fields: 'id,message,created_time,permalink_url',
      access_token: token
    });

    const url = `${GRAPH_API_URL}/${PAGE_ID}/posts?${queryParams.toString()}`;
    const response = await fetchWithRetry(url);

    if (!response.ok) {
      let errorReason = `HTTP ${response.status}`;
      try {
        const errData = await response.json();
        if (errData?.error?.message) {
          errorReason = errData.error.message;
        }
      } catch (_) {}
      throw new Error(`Meta API Failure: ${errorReason}`);
    }

    let data;
    try {
      data = await response.json();
    } catch (e) {
      throw new Error("Failed to parse Facebook API response as JSON");
    }

    const rawPosts = data?.data || [];
    const parsedItems = parseDevotionalFeed(rawPosts);

    // Track existing to identify new ones for push notifications
    const existingIds = new Set((await prisma.devotional.findMany({ select: { id: true } })).map(d => d.id));

    await DevotionalService.upsertDevotionals(parsedItems);

    const newItems = parsedItems.filter(item => !existingIds.has(item.id));
    if (newItems.length > 0) {
      // Import dynamically to avoid circular dependencies if any
      const { sendPushNotificationToAll } = await import('@/lib/services/pushService');
      const latestItem = newItems[0];
      await sendPushNotificationToAll({
        title: "New Devotional Available",
        body: latestItem.title,
        url: "/"
      });
    }

    // Fetch and cache multi-translation scripture verses. Collect any problems
    // so we can alert once per run rather than spamming per devotional.
    const emptyVerses: { title: string; reference: string; reason: string }[] = [];
    const partialVerses: { title: string; reference: string; failed: string[] }[] = [];

    for (const item of parsedItems) {
      try {
        const result = await fetchAndCacheScripture(item.id, item.scripture);
        if (isScriptureFetchEmpty(result)) {
          emptyVerses.push({
            title: item.title,
            reference: item.scripture || '(none)',
            reason: result.parsed ? 'every translation failed to fetch' : 'reference could not be parsed',
          });
        } else if (result.failed.length > 0) {
          partialVerses.push({ title: item.title, reference: item.scripture, failed: result.failed });
        }
      } catch (err: any) {
        console.error(`Scripture caching failed for ${item.id}: ${err.message}`);
        emptyVerses.push({ title: item.title, reference: item.scripture || '(none)', reason: err.message });
      }
    }

    if (emptyVerses.length > 0) {
      const lines = emptyVerses
        .map((e) => `• **${e.title}** — \`${e.reference}\` (${e.reason})`)
        .join('\n');
      await sendDiscordAlert({
        title: '🔴 Scripture Verses Missing',
        description:
          `These devotional(s) scraped with **no usable verse text** — the reader will show a fallback notice. ` +
          `Check the reference in the CMS and re-fetch:\n\n${lines}`,
        color: DISCORD_RED,
      });
    }
    if (partialVerses.length > 0) {
      const lines = partialVerses
        .map((p) => `• **${p.title}** — \`${p.reference}\` (missing: ${p.failed.join(', ')})`)
        .join('\n');
      await sendDiscordAlert({
        title: '🟠 Some Translations Missing',
        description: `Partial scripture fetch — some translations failed:\n\n${lines}`,
        color: DISCORD_AMBER,
      });
    }

    // Remove devotionals (and their audio) older than a year, old analytics and sync logs.
    try {
      const removed = await runRetention();
      if (removed.devotionals || removed.analyticsEvents || removed.audioFailures) {
        console.warn('retention', removed);
      }
    } catch (pruneErr) {
      console.error("Retention cleanup failed:", pruneErr);
    }

    await DevotionalService.updateTokenStatus('ACTIVE');
    await DevotionalService.logCronExecution('SUCCESS', parsedItems.length);

    if (newItems.length > 0) {
      after(async () => {
        for (const item of newItems) {
          try {
            console.log(`Auto-generating audio for new devotional: ${item.id}`);
            await generateDevotionalAudio(item.id);
          } catch (audioErr: any) {
            console.error(`Auto audio generation failed for ${item.id}:`, audioErr);
          }
        }
      });
    }

    // Revalidate landing page cache for on-demand ISR
    revalidatePath('/');
    revalidateTag(DEVOTIONALS_TAG, {});

    return NextResponse.json({ 
      success: true, 
      message: `Synced ${parsedItems.length} entries.` 
    });

  } catch (error: any) {
    await DevotionalService.updateTokenStatus('EXPIRED');
    await DevotionalService.logCronExecution('FAILED', 0, error.message);
    await sendDiscordAlert({
      title: '🔴 Scraper Pipeline Failed',
      description: `The daily devotional scraper failed with the following error:\n\n\`\`\`\n${error.message}\n\`\`\``,
      color: DISCORD_RED,
    });
    
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    // Fail closed: without a configured secret we cannot authenticate the cron.
    console.error("Scrape cron invoked but CRON_SECRET is not set.");
    return NextResponse.json({ success: false, error: "Server not configured" }, { status: 500 });
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  // Once a day: tell Discord about an error spike or a day with no visits.
  after(() => runHealthAlerts());

  return runScraperPipeline();
}

export async function POST(request: NextRequest) {
  // Admin session cookie required for manual syncs.
  const sessionToken = request.cookies.get('admin_session')?.value;
  if (!(await verifyAdminToken(sessionToken))) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  return runScraperPipeline();
}
