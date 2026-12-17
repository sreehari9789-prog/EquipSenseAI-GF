const CACHE_NAME = 'equipsense-pwa-v1';
const STATIC_ASSETS = ['/', '/index.html', '/favicon.svg', '/icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Cache-first with background refresh for viewed Knowledge Library manuals
  if (url.pathname.startsWith('/api/knowledge/documents')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        try {
          const networkResp = await fetch(request);
          if (networkResp.ok) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch {
          const cached = await cache.match(request);
          return cached || new Response(JSON.stringify({ error: 'Offline: manual not cached yet' }), { status: 503 });
        }
      }),
    );
    return;
  }

  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(request).catch(() => caches.match(request).then(res => res || caches.match('/index.html'))),
  );
});
