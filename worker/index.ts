/// <reference lib="webworker" />

// Export empty object to tell TS this is a module, not a script
export {};

declare const self: ServiceWorkerGlobalScope;

// Fire-and-forget analytics ping to the campaign tracker. Failures are ignored
// so they never block notification display or navigation.
function trackPush(campaignId: string | undefined, event: 'delivered' | 'clicked') {
  if (!campaignId) return Promise.resolve();
  return fetch('/api/push/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ campaignId, event }),
    keepalive: true,
  }).catch(() => {});
}

self.addEventListener('push', (event) => {
  if (event.data) {
    try {
      const data = event.data.json();
      const campaignId: string | undefined = data.campaignId;
      event.waitUntil(
        Promise.all([
          self.registration.showNotification(data.title, {
            body: data.body,
            icon: '/icons/icon-192.png',
            badge: '/icons/favicon-32x32.png',
            data: { url: data.url, campaignId },
          }),
          trackPush(campaignId, 'delivered'),
        ])
      );
    } catch (e) {
      // Not JSON, just text
      event.waitUntil(
        self.registration.showNotification('New Devotional', {
          body: event.data.text(),
          icon: '/icons/icon-192.png',
        })
      );
    }
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/';
  const campaignId: string | undefined = event.notification.data?.campaignId;

  event.waitUntil(
    Promise.all([
      trackPush(campaignId, 'clicked'),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        for (let i = 0; i < windowClients.length; i++) {
          const client = windowClients[i];
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlToOpen);
        }
      }),
    ])
  );
});
