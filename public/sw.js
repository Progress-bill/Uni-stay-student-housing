const CACHE_VERSION = 'offcampus-pwa-v2';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/off-campus-logo.png',
  '/favicon-64.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon-180.png'
];

// Install: precache core app shell for fast startup & installability
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

// Activate: remove outdated caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch: network-first for navigation, bypass API/auth/video range streams, SWR for static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // Never intercept range requests (critical for smooth HTML5 video streaming)
  if (request.headers.get('range')) return;

  const url = new URL(request.url);

  // Only cache same-origin requests (leave Cloudinary videos/images & map tiles direct)
  if (url.origin !== self.location.origin) return;

  // Never cache API calls or uploads so live room availability & auth remain real-time
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) {
    return;
  }

  // Navigation requests (HTML): serve cached app shell immediately so PWA launches straight
  // into the modernized animated launch screen without lingering on the static OS splash,
  // while silently refreshing the cached HTML in the background.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match('/index.html').then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && response.ok) {
                cache.put('/index.html', response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached);

          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Same-origin static assets (JS, CSS, icons, manifest): stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
