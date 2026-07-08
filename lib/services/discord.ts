import { prisma } from '../db';

// Discord embed colours (decimal, as the API expects).
export const DISCORD_RED = 12853075;
export const DISCORD_AMBER = 16763904;
export const DISCORD_GREEN = 3066993;

export interface DiscordAlert {
  title: string;
  description: string;
  /** Embed sidebar colour (decimal). Defaults to red. */
  color?: number;
}

/**
 * Resolve the Discord webhook URL. A value saved in SystemMeta (set via the
 * admin settings) takes precedence over the DISCORD_WEBHOOK_URL env var.
 */
async function resolveWebhookUrl(): Promise<string | undefined> {
  let webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  try {
    const meta = await prisma.systemMeta.findUnique({ where: { key: 'DISCORD_WEBHOOK_URL' } });
    if (meta?.value) webhookUrl = meta.value;
  } catch {
    // DB unavailable — fall back to the env var (or undefined).
  }
  return webhookUrl;
}

/**
 * Post an alert embed to the configured Discord webhook. Never throws — a
 * failed alert must not break the operation that triggered it. No-ops silently
 * when no webhook is configured.
 */
export async function sendDiscordAlert({ title, description, color = DISCORD_RED }: DiscordAlert): Promise<void> {
  const webhookUrl = await resolveWebhookUrl();
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'LWNRA Sync Monitor',
        embeds: [
          {
            title,
            color,
            description,
            timestamp: new Date().toISOString(),
            footer: { text: 'LWNRA Devotional Operations Dashboard' },
          },
        ],
      }),
    });
  } catch (e) {
    console.error('Failed to send Discord alert:', e);
  }
}
