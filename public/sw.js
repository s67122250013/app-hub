const CACHE_NAME = 'app-hub-shell-v1';
const STATIC_ASSETS = ['/favicon.svg', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

function shouldBypassCache(url, request) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();

  // Strictly never cache Supabase API calls, auth, rest, realtime, storage, functions, or JSON data
  if (
    host.includes('supabase.co') ||
    host.includes('supabase.in') ||
    path.includes('/auth/') ||
    path.includes('/rest/') ||
    path.includes('/storage/') ||
    path.includes('/realtime/') ||
    path.includes('/functions/') ||
    path.endsWith('.json')
  ) {
    return true;
  }

  const accept = request.headers.get('accept') || '';
  if (accept.includes('application/json')) return true;

  // Only cache same-origin static assets
  if (url.origin !== self.location.origin) return true;

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypassCache(url, request)) {
    return;
  }

  // Navigation requests: always network-first, no stale HTML leaking auth state
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request));
    return;
  }

  // Static same-origin icons & manifest: stale-while-revalidate
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      }),
    );
  }
});
