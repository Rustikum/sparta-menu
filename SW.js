/* =========================================================
   sw.js — Service Worker для кэширования картинок
   Кэширует фото с Google Drive и локальные img/
   ========================================================= */

const CACHE_VERSION = 'sparta-images-v1';
const CACHE_NAME = CACHE_VERSION;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  const isImage =
    req.destination === 'image' ||
    url.hostname.endsWith('googleusercontent.com') ||
    url.hostname === 'drive.google.com' ||
    /\.(jpe?g|png|webp|gif|svg)$/i.test(url.pathname);

  if (!isImage) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(req).then(cached => {
        const networkPromise = fetch(req).then(resp => {
          if (resp && (resp.ok || resp.type === 'opaque' || resp.status === 304)) {
            cache.put(req, resp.clone()).catch(() => {});
          }
          return resp;
        }).catch(() => null);

        if (cached) {
          // Отдаём из кэша сразу, сеть параллельно обновляет
          networkPromise.catch(() => {});
          return cached;
        }

        return networkPromise.then(resp =>
          resp || new Response('', { status: 504, statusText: 'Offline' })
        );
      })
    )
  );
});