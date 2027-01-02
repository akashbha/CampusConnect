/* Generated at build time. Only public build assets are cached. */
const BUILD_ID = __BUILD_ID__;
const PRECACHE_URLS = __PRECACHE_URLS__;
const CACHE_PREFIX = 'campus-connect-static-';
const CACHE_NAME = CACHE_PREFIX + BUILD_ID;
const STATIC_PATHS = new Set(PRECACHE_URLS);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  // A waiting update activates only after the user chooses to reload.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = (await caches.keys()).filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    // Keep one previous build for open tabs that still reference its hashed assets.
    for (const key of keys.slice(0, -1)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  if (url.search || (!STATIC_PATHS.has(url.pathname) && !url.pathname.startsWith('/assets/'))) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const current = await cache.match(request);
    if (current) return current;
    // Old tabs may still reference a hashed asset from the preceding build.
    if (url.pathname.startsWith('/assets/')) {
      for (const key of (await caches.keys()).filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)) {
        const previous = await (await caches.open(key)).match(request);
        if (previous) return previous;
      }
    }
    return fetch(request);
  })());
});
