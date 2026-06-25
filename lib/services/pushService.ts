import webpush from 'web-push';
import { prisma } from '@/lib/db';

webpush.setVapidDetails(
  'mailto:admin@lwnra-devo.vercel.app',
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string,
  process.env.VAPID_PRIVATE_KEY as string
);

export async function sendPushNotificationToAll(payload: { title: string; body: string; url?: string }) {
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    console.warn("VAPID keys missing, skipping push notifications.");
    return;
  }

  const subscriptions = await prisma.pushSubscription.findMany();
  if (subscriptions.length === 0) return;

  // Record this send as a campaign so the service worker can report
  // delivered / clicked counts back against it.
  let campaignId: string | undefined;
  try {
    const campaign = await prisma.pushCampaign.create({
      data: {
        title: payload.title,
        body: payload.body,
        url: payload.url,
        recipients: subscriptions.length,
      },
    });
    campaignId = campaign.id;
  } catch (err) {
    console.error("Failed to create push campaign record:", err);
  }

  const failedIds: string[] = [];
  // Embed campaignId so the worker can attribute delivered/clicked events.
  const payloadString = JSON.stringify({ ...payload, campaignId });

  const notifications = subscriptions.map(async (sub: any) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        payloadString
      );
    } catch (error: any) {
      // If the subscription is expired or invalid (410 or 404), mark it for deletion
      if (error.statusCode === 410 || error.statusCode === 404) {
        failedIds.push(sub.id);
      } else {
        console.error('Failed to send push notification:', error);
      }
    }
  });

  await Promise.all(notifications);

  // Adjust recipients to reflect only successful sends.
  if (campaignId && failedIds.length > 0) {
    try {
      await prisma.pushCampaign.update({
        where: { id: campaignId },
        data: { recipients: Math.max(0, subscriptions.length - failedIds.length) },
      });
    } catch (err) {
      console.error("Failed to adjust campaign recipient count:", err);
    }
  }

  if (failedIds.length > 0) {
    try {
      await prisma.pushSubscription.deleteMany({
        where: {
          id: { in: failedIds }
        }
      });
      console.log(`Pruned ${failedIds.length} expired push subscriptions.`);
    } catch (err) {
      console.error("Failed to batch delete expired subscriptions:", err);
    }
  }
}
