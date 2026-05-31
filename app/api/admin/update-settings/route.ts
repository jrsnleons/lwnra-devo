import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.ADMIN_PASSWORD || "default_fallback_secret_change_me");

export async function POST(request: NextRequest) {
  // 1. Verify session
  const sessionToken = request.cookies.get("admin_session")?.value;
  if (!sessionToken) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    await jwtVerify(sessionToken, SECRET);
  } catch (err) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  // 2. Save settings to DB
  try {
    const { fbAccessToken, discordWebhookUrl, announcementText, announcementActive } = await request.json();

    if (fbAccessToken !== undefined) {
      await prisma.systemMeta.upsert({
        where: { key: "FB_ACCESS_TOKEN" },
        update: { value: fbAccessToken },
        create: { key: "FB_ACCESS_TOKEN", value: fbAccessToken },
      });

      // Also set token created date to today
      await prisma.systemMeta.upsert({
        where: { key: "FB_TOKEN_CREATED_AT" },
        update: { value: new Date().toISOString() },
        create: { key: "FB_TOKEN_CREATED_AT", value: new Date().toISOString() },
      });
    }

    if (discordWebhookUrl !== undefined) {
      await prisma.systemMeta.upsert({
        where: { key: "DISCORD_WEBHOOK_URL" },
        update: { value: discordWebhookUrl },
        create: { key: "DISCORD_WEBHOOK_URL", value: discordWebhookUrl },
      });
    }

    if (announcementText !== undefined) {
      await prisma.systemMeta.upsert({
        where: { key: "ANNOUNCEMENT_TEXT" },
        update: { value: announcementText },
        create: { key: "ANNOUNCEMENT_TEXT", value: announcementText },
      });
    }

    if (announcementActive !== undefined) {
      const activeString = announcementActive ? "true" : "false";
      await prisma.systemMeta.upsert({
        where: { key: "ANNOUNCEMENT_ACTIVE" },
        update: { value: activeString },
        create: { key: "ANNOUNCEMENT_ACTIVE", value: activeString },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
