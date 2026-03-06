const CACHE_NAME = 'gzclp-android-v1';
const ASSETS = ['index.html', 'styles.css', 'app.js', 'manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate' && !ASSETS.some((a) => e.request.url.endsWith(a))) return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((r) => {
      const clone = r.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
      return r;
    }))
  );
});
