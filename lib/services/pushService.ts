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
  const payloadString = JSON.stringify(payload);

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
      // If the subscription is expired or invalid (410 or 404), delete it
      if (error.statusCode === 410 || error.statusCode === 404) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } });
      } else {
        console.error('Failed to send push notification:', error);
      }
    }
  });

  await Promise.all(notifications);
}
