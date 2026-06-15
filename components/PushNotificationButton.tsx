"use client";

import { useState, useEffect } from 'react';
import { Bell, BellOff } from 'lucide-react';

export default function PushNotificationButton() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
      setIsSupported(true);
      navigator.serviceWorker.ready.then(reg => {
        setRegistration(reg);
        reg.pushManager.getSubscription().then(sub => {
          if (sub && !(sub.expirationTime && Date.now() > sub.expirationTime - 5 * 60 * 1000)) {
            setSubscription(sub);
            setIsSubscribed(true);
          }
        });
      });
    }
  }, []);

  const subscribeButtonOnClick = async () => {
    if (!isSupported) return;
    try {
      const sub = await registration?.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      });
      setSubscription(sub || null);
      setIsSubscribed(true);
      await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      });
    } catch (err) {
      console.error("Failed to subscribe to push notifications", err);
    }
  };

  const unsubscribeButtonOnClick = async () => {
    if (subscription) {
      try {
        await subscription.unsubscribe();
        await fetch('/api/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        setSubscription(null);
        setIsSubscribed(false);
      } catch (err) {
        console.error("Failed to unsubscribe", err);
      }
    }
  };

  if (!isSupported) return null;

  return (
    <button
      onClick={isSubscribed ? unsubscribeButtonOnClick : subscribeButtonOnClick}
      className={`p-2 border rounded-sm transition-colors duration-200 ${
        isSubscribed
          ? 'border-[#c9a96e]/50 text-[#c9a96e] hover:border-[#c9a96e]/80 hover:bg-[#c9a96e]/5'
          : 'border-[#c9a96e]/20 text-[#c9a96e] hover:border-[#c9a96e]/50'
      }`}
      title={isSubscribed ? "Disable Notifications" : "Enable Notifications"}
    >
      {isSubscribed ? <Bell size={14} /> : <BellOff size={14} />}
    </button>
  );
}
