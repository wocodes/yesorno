// YesOrNo Service Worker v4
const CACHE_NAME = 'yesorno-cache-v4';
const STATIC_ASSETS = [
  '/manifest.json',
  '/icons/icon.svg',
  '/og-image.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  // Force new service worker to activate immediately
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Purging outdated cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Bypass local development environments entirely
  if (
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.port === '5173' ||
    url.port === '5174'
  ) {
    return;
  }

  // Avoid handling browser extensions, blob URLs, or data URLs
  if (
    url.protocol.startsWith('chrome-extension') ||
    url.protocol.startsWith('blob') ||
    url.protocol.startsWith('data')
  ) {
    return;
  }

  // NETWORK-ONLY for all dynamic API endpoints, PHP endpoints, and SQLite feeds
  // This guarantees mobile PWAs always see fresh live debates, votes, and user profiles!
  if (
    url.pathname.endsWith('.php') ||
    url.pathname.includes('/api-') ||
    url.pathname.includes('/ai-curator') ||
    url.searchParams.has('action') ||
    url.pathname.includes('/data/')
  ) {
    return; // Let standard browser fetch handle it with network
  }

  // NETWORK-FIRST for HTML page navigation
  // Ensures fresh index.html with latest JS bundle hashes is loaded when online,
  // falling back to cached index.html only if completely offline.
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match('/index.html').then((cached) => {
            return cached || caches.match('/');
          });
        })
    );
    return;
  }

  // STALE-WHILE-REVALIDATE for static hashed assets (/assets/*, fonts, icons)
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        }).catch(() => {/* Offline fallback */});

        return cachedResponse || fetchPromise;
      })
    );
  }
});

// 3VIA-GO Web Push handler: fetches the latest unread alert
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const isDedicated = self.location.hostname.includes('3viago.com');
    let title = '🔔 3VIA-GO update';
    let body = "Tap to see what's waiting for you on 3VIA-GO.";
    let url = isDedicated ? '/' : '/trivia/';
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub && sub.endpoint) {
        const res = await fetch('/api-trivia.php?action=pending_push&endpoint=' + encodeURIComponent(sub.endpoint));
        const data = await res.json();
        if (data && data.alert) {
          title = data.alert.title || title;
          body = data.alert.body || body;
          url = isDedicated ? '/' : (data.alert.url || url);
        }
      }
    } catch { /* fallback to default copy */ }
    await self.registration.showNotification(title, {
      body,
      icon: '/trivia-icon.png?v=2',
      badge: '/trivia-icon.png?v=2',
      data: { url }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const isDedicated = self.location.hostname.includes('3viago.com');
  const url = (event.notification.data && event.notification.data.url) || (isDedicated ? '/' : '/trivia/');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ((c.url.includes('3viago.com') || c.url.includes('/trivia')) && 'focus' in c) return c.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
