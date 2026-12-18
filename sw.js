const CACHE_VERSION = '2026-12-16-draft1-63371465f6';
// ^ Replaced automatically by scripts/release.mjs with a hash of every deployed file.

const CACHE_PREFIX = 'umrah-companion-';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

// Every file the app needs. Paths are relative to this file, so the app
// works at a domain root or in a GitHub Pages repository subdirectory.
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './js/content.js',
  './js/counter.js',
  './js/store.js',
  './js/codec.js',
  './js/i18n.js',
  './js/maps-store.js',
  './content.json',
  './content.ar.json',
  './quran-duas.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // cache: 'reload' bypasses the HTTP cache so one version is stored whole.
      await cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })));
    } catch (err) {
      await caches.delete(CACHE_NAME); // never leave a half-filled cache
      throw err;                        // install fails; the previous version stays active
    }
    // First install only: take control at once. Updates wait for the user.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME) // only this app's old caches
      .map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (msg.type === 'CHECK') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      const missing = [];
      for (const u of ASSETS) if (!(await cache.match(u))) missing.push(u);
      const port = event.ports && event.ports[0];
      const reply = { ok: missing.length === 0, missing, version: CACHE_VERSION, count: ASSETS.length - missing.length };
      if (port) port.postMessage(reply); else if (event.source) event.source.postMessage(reply);
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    return fetch(req);
  })());
});
