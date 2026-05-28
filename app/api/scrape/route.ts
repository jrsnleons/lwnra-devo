import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

const GRAPH_API_URL = 'https://graph.facebook.com/v25.0';

function parseDevotionalFeed(postsJson: any[]) {
  return postsJson
    .filter(post => {
      if (!post.message) return false;
      // Convert the string to lowercase to prevent case-sensitivity misses
      return post.message.toLowerCase().includes('daily devotional');
    })
    .map(post => {
      const text = post.message.replace(/\r\n/g, '\n').trim();
      const lines = text.split('\n').map((line: string) => line.trim());

      // 1. Scripture
      const scriptureMatch = text.match(/Read\s+([1-3]?\s*[A-Za-z\s]+?\s*\d+:\d+(?:-\d+)?)/);
      const scripture = scriptureMatch ? scriptureMatch[1].trim() : "Unknown Scripture";

      // 2. Verses
      const verses = lines.filter((line: string) => /^\d+\s+/.test(line));

      // 3. Reflection Questions
      let reflectionQuestions: string[] = [];
      const reflectSectionMatch = text.match(/REFLECT & APPLY([\s\S]*?)(?=\n[A-Z’'’\s]{5,}\n|\nPrayer)/i);
      if (reflectSectionMatch) {
        reflectionQuestions = reflectSectionMatch[1]
          .split('\n')
          .map((q: string) => q.trim())
          .filter((q: string) => q.length > 0 && q.endsWith('?') && !q.toLowerCase().startsWith('apply:'));
      }

      // 4. Advanced Reflection Engine (Title & Clean Body Extraction)
      let title = "Untitled Devotional";
      let content = "";

      const middleBlockMatch = text.match(/REFLECT & APPLY[\s\S]*?\n\n([\s\S]*?)\n+Prayer/i);
      if (middleBlockMatch) {
        const middleBlock = middleBlockMatch[1].trim();
        let middleLines = middleBlock.split('\n').map((l: string) => l.trim()).filter((l: string) => l.length > 0);

        if (middleLines.length > 0) {
          title = middleLines[0]; // Isolate Title
          middleLines.shift();

          // Explicitly catch and omit structural source subtitle indicators
          const omittedSubtitles = ["reflections in grace", "my daily bread", "daily bread"];
          if (middleLines.length > 0 && omittedSubtitles.includes(middleLines[0].toLowerCase())) {
            middleLines.shift(); 
          }

          content = middleLines.join('\n\n'); // Reassemble clean paragraphs
        }
      }

      // 5. Prayer
      const prayerMatch = text.match(/\nPrayer\.?\s*\n([\s\S]*)$/i);
      const prayer = prayerMatch ? prayerMatch[1].trim() : "Prayer block not found";

      return {
        id: post.id,
        created_time: post.created_time,
        permalink_url: post.permalink_url,
        parsed_data: {
          SCRIPTURE: scripture,
          VERSES: verses,
          REFLECTION_QUESTIONS: reflectionQuestions,
          TITLE: title,
          CONTENT: content,
          PRAYER: prayer
        }
      };
    });
}

// 🏗️ Central Extraction Engine Wrapper
async function runScraperPipeline(isAuthorized: boolean) {
  // Global block for production environments
  if (process.env.NODE_ENV === 'production' && !isAuthorized) {
    return NextResponse.json({ success: false, error: "Unauthorized access" }, { status: 401 });
  }

  const pageId = '164421594332429'; 
  const token = process.env.FB_ACCESS_TOKEN;

  if (!token) {
    return NextResponse.json({ success: false, error: "Missing config flags" }, { status: 500 });
  }

  try {
    const queryParams = new URLSearchParams({
      limit: '5',
      fields: 'id,message,created_time,permalink_url',
      access_token: token
    });

    const url = `${GRAPH_API_URL}/${pageId}/posts?${queryParams.toString()}`;
    const response = await fetch(url);
    const data = await response.json();

    // 🛡️ THE ERROR GUARD: Explicitly intercept rejected API authentications
    if (!response.ok) {
      const metaErrorReason = data?.error?.message || `HTTP status exception: ${response.status}`;
      throw new Error(`Meta API Failure: ${metaErrorReason}`);
    }

    const rawPosts = data.data || [];
    const parsedItems = parseDevotionalFeed(rawPosts);

    // 1. Process and insert/update latest parsed entries
    for (const item of parsedItems) {
      await prisma.devotional.upsert({
        where: { id: item.id },
        update: {
          title: item.parsed_data.TITLE,
          content: item.parsed_data.CONTENT 
        }, 
        create: {
          id: item.id,
          createdTime: new Date(item.created_time),
          permalinkUrl: item.permalink_url,
          scripture: item.parsed_data.SCRIPTURE,
          verses: item.parsed_data.VERSES,
          reflectionQuestions: item.parsed_data.REFLECTION_QUESTIONS,
          title: item.parsed_data.TITLE,
          content: item.parsed_data.CONTENT,
          prayer: item.parsed_data.PRAYER,
        }
      });
    }

    // 🧹 2. THE 7-DAY RETENTION ENGINE
    // Calculate the precise date marker for exactly 7 days into the past
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Cascading delete everything older than that date threshold marker
    const pruneResult = await prisma.devotional.deleteMany({
      where: {
        createdTime: {
          lt: sevenDaysAgo // Less Than (older than) 7 days ago
        }
      }
    });

    // Update system metadata status flags
    await prisma.systemMeta.upsert({
      where: { key: 'FB_TOKEN_STATUS' },
      update: { value: 'ACTIVE' },
      create: { key: 'FB_TOKEN_STATUS', value: 'ACTIVE' }
    });

    // Write a successful audit record to logs
    await prisma.cronLog.create({
      data: { status: "SUCCESS", postsSynced: parsedItems.length }
    });

    return NextResponse.json({ 
      success: true, 
      message: `Synced ${parsedItems.length} entries. Purged ${pruneResult.count} stale records.` 
    });

  } catch (error: any) {
    // 🚨 FAIL HOOK: Triggered seamlessly if fetch rejects or error guard fires
    await prisma.systemMeta.upsert({
      where: { key: 'FB_TOKEN_STATUS' },
      update: { value: 'EXPIRED' },
      create: { key: 'FB_TOKEN_STATUS', value: 'EXPIRED' }
    });
    
    await prisma.cronLog.create({
      data: { 
        status: "FAILED", 
        postsSynced: 0, 
        errorMessage: error.message || "Unknown data sync crash exception." 
      }
    });
    
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// ⏰ AUTOMATED CRON EDGE ENTRYWAY (Handles standard automated GET requests)
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const isHeaderValid = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  
  return runScraperPipeline(isHeaderValid);
}

// 🛡️ SECURE MANUAL BUTTON OVERRIDE ENTRYWAY (Handles hidden encrypted body payloads)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const isBodyTokenValid = body?.secret === process.env.CRON_SECRET;
    
    return runScraperPipeline(isBodyTokenValid);
  } catch {
    return NextResponse.json({ success: false, error: "Invalid payload layout structure" }, { status: 400 });
  }
}
