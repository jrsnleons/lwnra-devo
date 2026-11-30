"use client";

import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics/client';

type State = 'unsupported' | 'off' | 'on' | 'blocked' | 'busy';

/** True when the subscription was made with a different VAPID key than the current one. */
function madeWithOldKey(sub: PushSubscription): boolean {
  const current = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const used = sub.options?.applicationServerKey;
  if (!current || !used) return false;
  const b64 = current.replace(/-/g, '+').replace(/_/g, '/');
  const want = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), c => c.charCodeAt(0));
  const have = new Uint8Array(used);
  return have.length !== want.length || have.some((b, i) => b !== want[i]);
}

/** The morning push notification: whether it's on for this device, and a toggle. */
export function useReminder() {
  const [state, setState] = useState<State>('unsupported');
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    let cancelled = false;
    setState(Notification.permission === 'denied' ? 'blocked' : 'off');
    navigator.serviceWorker.ready.then(reg => {
      if (cancelled) return;
      setRegistration(reg);
      reg.pushManager.getSubscription().then(sub => {
        if (cancelled || !sub) return;
        // A subscription about to expire is as good as none.
        if (sub.expirationTime && Date.now() > sub.expirationTime - 5 * 60 * 1000) return;
        // After a VAPID key change, pushes to this subscription can no longer be
        // delivered. Drop it and show the reminder as off so it can be turned on again.
        if (madeWithOldKey(sub)) {
          const { endpoint } = sub;
          sub.unsubscribe().catch(() => {});
          fetch('/api/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint }),
          }).catch(() => {});
          return;
        }
        setSubscription(sub);
        setState('on');
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async (): Promise<string | null> => {
    if (!registration) return 'Reminders are not available in this browser.';
    const was = state;
    setState('busy');
    try {
      if (was === 'on' && subscription) {
        await subscription.unsubscribe();
        await fetch('/api/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        setSubscription(null);
        setState('off');
        return 'Morning reminder turned off.';
      }
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      });
      await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      });
      setSubscription(sub);
      setState('on');
      track('reminder_on');
      return 'You’ll get a reminder when each morning’s devotional is ready.';
    } catch {
      const blocked = Notification.permission === 'denied';
      setState(blocked ? 'blocked' : was);
      return blocked
        ? 'Notifications are blocked for this site. Allow them in your browser settings to get the reminder.'
        : 'Could not change the reminder. Try again.';
    }
  };

  return { state, toggle };
}
