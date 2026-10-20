import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifyAdminToken } from '@/lib/auth';
import { getMaintenance } from '@/lib/services/siteStatus';

/**
 * For reader pages: whether to show the "back soon" page instead. Admins get
 * through so they can check the site while it is paused.
 */
export async function readerGate(): Promise<{ isAdmin: boolean; paused: boolean; blocked: boolean; message: string }> {
  const store = await cookies();
  const [isAdmin, pause] = await Promise.all([verifyAdminToken(store.get(SESSION_COOKIE)?.value), getMaintenance()]);
  return { isAdmin, paused: pause.on, blocked: pause.on && !isAdmin, message: pause.message };
}
