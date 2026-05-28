import { NextRequest, NextResponse } from 'next/server';
import { parseDevotionalFeed } from '@/lib/parsers/devotional';
import { DevotionalService } from '@/lib/services/devotionalService';

const GRAPH_API_URL = 'https://graph.facebook.com/v25.0';
const PAGE_ID = '164421594332429';

async function runScraperPipeline() {
  const token = process.env.FB_ACCESS_TOKEN;

  if (!token) {
    return NextResponse.json({ success: false, error: "Missing Facebook access token" }, { status: 500 });
  }

  try {
    const queryParams = new URLSearchParams({
      limit: '5',
      fields: 'id,message,created_time,permalink_url',
      access_token: token
    });

    const url = `${GRAPH_API_URL}/${PAGE_ID}/posts?${queryParams.toString()}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      const errorReason = data?.error?.message || `HTTP ${response.status}`;
      throw new Error(`Meta API Failure: ${errorReason}`);
    }

    const rawPosts = data.data || [];
    const parsedItems = parseDevotionalFeed(rawPosts);

    await DevotionalService.upsertDevotionals(parsedItems);
    const pruneResult = await DevotionalService.pruneOldDevotionals(7);
    await DevotionalService.updateTokenStatus('ACTIVE');
    await DevotionalService.logCronExecution('SUCCESS', parsedItems.length);

    return NextResponse.json({ 
      success: true, 
      message: `Synced ${parsedItems.length} entries. Purged ${pruneResult.count} stale records.` 
    });

  } catch (error: any) {
    await DevotionalService.updateTokenStatus('EXPIRED');
    await DevotionalService.logCronExecution('FAILED', 0, error.message);
    
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const isHeaderValid = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  
  if (!isHeaderValid) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  return runScraperPipeline();
}

export async function POST(request: NextRequest) {
  // Check for admin session cookie for manual syncs
  const session = request.cookies.get('admin_session');
  
  if (!session || session.value !== 'authenticated_token_confirmed') {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  return runScraperPipeline();
}
