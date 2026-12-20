/**
 * Invalidates any browser CacheStorage or PWA Service Worker cached responses
 * for /api/listings so deleted rooms can never reappear offline or on reload.
 */
export async function invalidateListingsCache() {
  if (typeof window === 'undefined') return;

  // 1. Purge matching /api/listings entries from all CacheStorage buckets
  if ('caches' in window) {
    try {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames.map(async (cacheName) => {
          try {
            const cache = await window.caches.open(cacheName);
            const requests = await cache.keys();
            await Promise.all(
              requests
                .filter((req) => req.url.includes('/api/listings'))
                .map((req) => cache.delete(req))
            );
          } catch {
            // ignore individual cache errors
          }
        })
      );
    } catch {
      // ignore CacheStorage access errors
    }
  }

  // 2. Notify active PWA Service Worker to purge any API listings cache
  if ('serviceWorker' in navigator) {
    try {
      const controller = navigator.serviceWorker.controller;
      if (controller) {
        controller.postMessage({ type: 'INVALIDATE_LISTINGS_CACHE' });
      }
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active && reg.active !== controller) {
        reg.active.postMessage({ type: 'INVALIDATE_LISTINGS_CACHE' });
      }
    } catch {
      // ignore SW messaging errors
    }
  }
}
