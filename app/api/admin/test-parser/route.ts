import { NextRequest, NextResponse } from "next/server";
import { parseDevotionalFeed } from "@/lib/parsers/devotional";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

export async function POST(request: NextRequest) {
  // 1. Verify admin session cookie
  const sessionToken = request.cookies.get("admin_session")?.value;
  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse body and test raw text parsing
  try {
    const { rawText } = await request.json();

    if (!rawText || typeof rawText !== "string") {
      return NextResponse.json({ success: false, error: "Raw text is required" }, { status: 400 });
    }

    // Prepend 'Daily Devotional' if not already present to ensure it passes the parse filter
    const hasDailyDevotional = rawText.toLowerCase().includes("daily devotional");
    const textToParse = hasDailyDevotional ? rawText : `Daily Devotional\n${rawText}`;

    const rawPost = {
      id: "test-post-id",
      message: textToParse,
      created_time: new Date().toISOString(),
      permalink_url: "https://facebook.com/test-post-tester"
    };

    const parsedResults = parseDevotionalFeed([rawPost]);

    if (parsedResults.length === 0) {
      return NextResponse.json({ 
        success: false, 
        error: "Failed to parse devotional. Ensure there are 'REFLECT & APPLY', a title section, and a 'Prayer' section." 
      }, { status: 400 });
    }

    return NextResponse.json({ success: true, devotional: parsedResults[0] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
