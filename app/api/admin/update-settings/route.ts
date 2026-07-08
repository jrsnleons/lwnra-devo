import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

// Only accept Discord webhook hosts — the scraper later POSTs to this URL
// server-side, so we must not let it become an arbitrary SSRF target.
function isValidDiscordWebhook(url: string): boolean {
  if (url === "") return true; // allow clearing the webhook
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      (u.hostname === "discord.com" ||
        u.hostname === "discordapp.com" ||
        u.hostname.endsWith(".discord.com")) &&
      u.pathname.startsWith("/api/webhooks/")
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  // Save settings to DB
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
      if (!isValidDiscordWebhook(discordWebhookUrl)) {
        return NextResponse.json(
          { success: false, error: "Discord webhook URL must be a valid https discord.com webhook." },
          { status: 400 }
        );
      }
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
    console.error("update-settings error:", error);
    return NextResponse.json({ success: false, error: "Failed to save settings" }, { status: 500 });
  }
}
