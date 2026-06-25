import { prisma } from '@/lib/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminClientDashboard from "@/components/AdminClientDashboard";
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Admin Dashboard - LWNRA Devotionals",
  robots: {
    index: false,
    follow: false,
  }
};

export const revalidate = 0;

export default async function AdminDashboard() {
  // Fallback check (proxy.ts is primary)
  const cookieStore = await cookies();
  if (!cookieStore.get('admin_session')) {
    redirect('/admin-login');
  }

  let dbStatus = "CONNECTED";
  let totalDevotionals = 0;
  let logs: any[] = [];
  let devotionals: any[] = [];
  let pushCampaigns: any[] = [];
  let tokenCreatedAt: string | null = null;
  let configuredWebhookUrl: string | null = null;
  let configuredAnnouncementActive = false;
  let configuredAnnouncementText = '';

  try {
    totalDevotionals = await prisma.devotional.count();

    logs = await prisma.cronLog.findMany({
      orderBy: { triggeredAt: 'desc' },
      take: 100,
    });

    devotionals = await prisma.devotional.findMany({
      orderBy: { createdTime: 'desc' },
      include: { scriptureVerses: true },
    });

    pushCampaigns = await prisma.pushCampaign.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const tokenMeta = await prisma.systemMeta.findUnique({
      where: { key: 'FB_TOKEN_CREATED_AT' }
    });
    tokenCreatedAt = tokenMeta?.value || null;

    const webhookMeta = await prisma.systemMeta.findUnique({
      where: { key: 'DISCORD_WEBHOOK_URL' }
    });
    configuredWebhookUrl = webhookMeta?.value || null;

    const annActiveMeta = await prisma.systemMeta.findUnique({ where: { key: 'ANNOUNCEMENT_ACTIVE' } });
    const annTextMeta = await prisma.systemMeta.findUnique({ where: { key: 'ANNOUNCEMENT_TEXT' } });

    configuredAnnouncementActive = annActiveMeta?.value === 'true';
    configuredAnnouncementText = annTextMeta?.value || '';

  } catch (err) {
    dbStatus = "DISCONNECTED";
  }

  // Serialize models for safe server-to-client boundaries
  const serializedLogs = logs.map(l => ({
    ...l,
    triggeredAt: l.triggeredAt.toISOString(),
  }));

  const serializedDevotionals = devotionals.map(d => ({
    ...d,
    createdTime: d.createdTime.toISOString(),
    fetchedAt: d.fetchedAt.toISOString(),
    publishAt: d.publishAt ? d.publishAt.toISOString() : null,
  }));

  const serializedCampaigns = pushCampaigns.map(c => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <AdminClientDashboard
      logs={serializedLogs}
      devotionals={serializedDevotionals}
      pushCampaigns={serializedCampaigns}
      tokenCreatedAt={tokenCreatedAt}
      dbStatus={dbStatus}
      totalDevotionals={totalDevotionals}
      configuredWebhookUrl={configuredWebhookUrl}
      configuredAnnouncementActive={configuredAnnouncementActive}
      configuredAnnouncementText={configuredAnnouncementText}
    />
  );
}
