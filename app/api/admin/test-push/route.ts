import { NextResponse } from 'next/server';
import { sendPushNotificationToAll } from '@/lib/services/pushService';
import { prisma } from '@/lib/db';

export async function POST() {
  try {
    // Check if there are any subscribers
    const count = await prisma.pushSubscription.count();
    
    if (count === 0) {
      return NextResponse.json({ error: 'No subscribers found. Please enable notifications on a device first.' }, { status: 400 });
    }

    await sendPushNotificationToAll({
      title: 'Test Notification',
      body: 'This is a test notification from the LWNRA Admin Dashboard. If you see this, push notifications are working perfectly!',
      url: '/'
    });

    return NextResponse.json({ success: true, count });
  } catch (error: any) {
    console.error('Error sending test push:', error);
    return NextResponse.json({ error: error.message || 'Failed to send test push notification' }, { status: 500 });
  }
}
