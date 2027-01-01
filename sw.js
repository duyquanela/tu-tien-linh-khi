const CACHE_NAME = 'ttlk-pwa-v1';
const ASSETS = [
  './',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS.map((url) =>
          fetch(url, { cache: 'reload' })
            .then((res) => {
              if (!res || !res.ok) return null;
              if (res.redirected) {
                const headers = new Headers(res.headers);
                return res.blob().then((body) =>
                  cache.put(url, new Response(body, { status: 200, statusText: 'OK', headers }))
                );
              }
              return cache.put(url, res);
            })
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  // Navigation requests: network-first (Safari redirect-safe) with offline fallback to cached './'
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.redirected) {
            const headers = new Headers(res.headers);
            return res.blob().then((body) => {
              const clean = new Response(body, { status: res.status, statusText: res.statusText, headers });
              if (res.status === 200) {
                const copy = clean.clone();
                caches.open(CACHE_NAME).then((c) => c.put('./', copy)).catch(() => {});
              }
              return clean;
            });
          }
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./'))
    );
    return;
  }

  // Static assets: cache-first with safe non-redirected network fallback
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
