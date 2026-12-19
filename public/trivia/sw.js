// 3VIA Service Worker v1 (scoped to /trivia/)
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 3VIA Web Push handler: fetches the latest unread alert
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let title = '🔔 3VIA update';
    let body = "Tap to see what's waiting for you on 3VIA.";
    let url = '/trivia/';
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub && sub.endpoint) {
        const res = await fetch('/api-trivia.php?action=pending_push&endpoint=' + encodeURIComponent(sub.endpoint));
        const data = await res.json();
        if (data && data.alert) {
          title = data.alert.title || title;
          body = data.alert.body || body;
          url = data.alert.url || url;
        }
      }
    } catch { /* fallback to default copy */ }
    await self.registration.showNotification(title, {
      body,
      icon: '/trivia-icon.png',
      badge: '/trivia-icon.png',
      data: { url }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/trivia/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.includes('/trivia') && 'focus' in c) return c.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
