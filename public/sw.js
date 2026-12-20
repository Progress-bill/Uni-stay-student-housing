// Single-Version Self-Cleaning Service Worker (No App Caching / No Stale Fallbacks)
// Ensures every browser and installed PWA always runs the ONE latest live version
// directly from the server and immediately purges any cached API or legacy copies.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

// Explicitly purge any cached /api/listings responses when notified by the app after a delete
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'INVALIDATE_LISTINGS_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys.map((key) =>
            caches.open(key).then((cache) =>
              cache.keys().then((reqs) =>
                Promise.all(
                  reqs
                    .filter((req) => req.url.includes('/api/listings'))
                    .map((req) => cache.delete(req))
                )
              )
            )
          )
        )
      )
    );
  }
});

// Pure network pass-through: never serve cached /api/* responses or stale fallbacks
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }
  event.respondWith(fetch(event.request));
});
