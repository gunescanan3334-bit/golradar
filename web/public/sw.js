// GolRadar minimal PWA service worker (network-first so live stats are always fresh)
const CACHE_NAME = 'golradar-pwa-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Never intercept SSE streams or API requests
  if (req.method !== 'GET' || req.url.includes('/api/')) {
    return;
  }
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
