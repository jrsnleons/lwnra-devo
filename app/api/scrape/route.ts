import { NextRequest, NextResponse } from 'next/server';
import { parseDevotionalFeed } from '@/lib/parsers/devotional';
import { DevotionalService } from '@/lib/services/devotionalService';
import { jwtVerify } from 'jose';

const GRAPH_API_URL = 'https://graph.facebook.com/v25.0';
const PAGE_ID = '164421594332429';
const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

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

    await DevotionalService.upsertDevotionals(parsedItems);
    // Pruning removed to maintain archive
    await DevotionalService.updateTokenStatus('ACTIVE');
    await DevotionalService.logCronExecution('SUCCESS', parsedItems.length);

    return NextResponse.json({ 
      success: true, 
      message: `Synced ${parsedItems.length} entries.` 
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
  const sessionToken = request.cookies.get('admin_session')?.value;
  
  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  return runScraperPipeline();
}
