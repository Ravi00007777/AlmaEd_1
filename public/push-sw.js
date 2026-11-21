// AlmaED push notifications (src/lib/push.ts): shows each one, and a tap opens its page.
self.addEventListener('push', (event) => {
  const p = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(p.title || 'AlmaED', { body: p.body || '', icon: '/icon.png', data: { url: p.url || '/' } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
