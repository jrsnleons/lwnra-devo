/// <reference lib="webworker" />

// Export empty object to tell TS this is a module, not a script
export {};

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('push', (event) => {
  if (event.data) {
    try {
      const data = event.data.json();
      event.waitUntil(
        self.registration.showNotification(data.title, {
          body: data.body,
          icon: '/icons/icon-192.png',
          badge: '/icons/favicon-32x32.png',
          data: data.url ? { url: data.url } : undefined,
        })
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
  
  event.waitUntil(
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
    })
  );
});
