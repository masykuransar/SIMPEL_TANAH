/* Sahabat Tanah service worker: app shell offline-first. */
const VERSION = 'sahabat-tanah-v4';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/rtrw-catalog.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

/** Ambil URL aset JS/CSS yang dirujuk index.html hasil build. */
const assetUrlsFromHtml = (html) => {
  const urls = new Set();
  const pattern = /(?:src|href)="(\/assets\/[^"?#]+)"/g;
  let match;
  while ((match = pattern.exec(html))) {
    urls.add(match[1]);
  }
  return Array.from(urls);
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Simpan app shell; entri opsional yang gagal tidak menggagalkan instalasi.
      await Promise.allSettled(
        SHELL_ASSETS.map(async (url) => {
          const response = await fetch(url, { cache: 'reload' });
          if (response.ok) await cache.put(url, response.clone());
        })
      );
      // Simpan juga bundel JS/CSS utama agar muat ulang pertama saat offline tetap berhasil.
      try {
        const indexResponse = await cache.match('/index.html');
        if (indexResponse) {
          const html = await indexResponse.clone().text();
          const assets = assetUrlsFromHtml(html);
          await Promise.allSettled(
            assets.map(async (url) => {
              const response = await fetch(url);
              if (response.ok) await cache.put(url, response.clone());
            })
          );
        }
      } catch {
        // Lanjutkan instalasi walau salah satu aset gagal diunduh.
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

const isStaticAsset = (pathname) =>
  pathname.startsWith('/assets/') ||
  pathname.startsWith('/icons/') ||
  /\.(?:css|js|mjs|png|jpe?g|webp|svg|ico|woff2?|json|txt|webmanifest)$/i.test(pathname);

const isCacheableEdgeApi = (url) =>
  url.hostname.endsWith('.workers.dev') &&
  (url.pathname === '/' ||
    url.pathname === '/api/rtrw' ||
    url.pathname === '/rtrw-catalog.json' ||
    url.pathname === '/api/kamus' ||
    url.pathname === '/kamus.json');

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Same-origin: app shell + static assets.
  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
            }
            return response;
          })
          .catch(async () => {
            const cached =
              (await caches.match('/index.html')) || (await caches.match('/'));
            return (
              cached ||
              new Response(
                '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — Sahabat Tanah</title><body style="font-family:system-ui,sans-serif;padding:24px;background:#f4f5f7;color:#0f172a"><h1 style="font-size:20px">Sahabat Tanah sedang offline</h1><p>Halaman belum tersimpan di perangkat ini. Sambungkan internet lalu muat ulang.</p></body></html>',
                { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
              )
            );
          })
      );
      return;
    }

    if (isStaticAsset(url.pathname)) {
      event.respondWith(
        caches.match(request).then((cached) => {
          const network = fetch(request)
            .then((response) => {
              if (response && response.ok) {
                const copy = response.clone();
                caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || network;
        })
      );
    }
    return;
  }

  // Cross-origin: stale-while-revalidate for static catalog APIs on Cloudflare Edge Worker
  if (isCacheableEdgeApi(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || Response.error());
        return cached || network;
      })
    );
    return;
  }

  // Cross-origin: cache web fonts. Map tiles and dynamic proxies stay network-only.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || Response.error());
      })
    );
  }
});
