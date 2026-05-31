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
      // Register SW if not already (handled by next-pwa, but we can access it here)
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
    if (!isSupported) {
      alert("Push notifications are not supported in this browser.");
      return;
    }

    try {
      const sub = await registration?.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      });
      
      setSubscription(sub || null);
      setIsSubscribed(true);

      // Send to server
      await fetch('/api/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sub),
      });

      alert("You are now subscribed to devotional notifications!");
    } catch (err) {
      console.error("Failed to subscribe to push notifications", err);
      if (Notification.permission === 'denied') {
        alert("You have blocked notifications. Please enable them in your browser settings.");
      } else {
        alert("Failed to subscribe to notifications.");
      }
    }
  };

  const unsubscribeButtonOnClick = async () => {
    if (subscription) {
      try {
        await subscription.unsubscribe();
        
        // Remove from server
        await fetch('/api/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });

        setSubscription(null);
        setIsSubscribed(false);
        alert("Notifications disabled.");
      } catch (err) {
        console.error("Failed to unsubscribe", err);
        alert("Failed to properly disable notifications. Please try again.");
      }
    }
  };

  if (!isSupported) {
    return null; // Don't show the button if Web Push isn't supported (e.g. old iOS)
  }

  return (
    <button
      onClick={isSubscribed ? unsubscribeButtonOnClick : subscribeButtonOnClick}
      className={`p-1.5 rounded-full transition-colors flex items-center justify-center ${
        isSubscribed 
          ? 'text-[#c9a96e] hover:bg-[#c9a96e]/10' 
          : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2620]'
      }`}
      title={isSubscribed ? "Disable Notifications" : "Enable Notifications"}
    >
      {isSubscribed ? <Bell size={18} /> : <BellOff size={18} />}
    </button>
  );
}
