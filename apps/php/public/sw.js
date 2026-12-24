/* AbhyasOS basic service worker — caches shell assets for offline/repeat visits.
   Register only on same-origin, HTTPS (or localhost) pages. */
(() => {
  'use strict';

  const CACHE_NAME = 'abhyasos-shell-v1';
  const SHELL_URLS = [
    '/',
    '/dashboard',
    '/notes',
    '/cbt',
    '/flashcards',
    '/revision',
    '/analytics',
    '/feeds',
    '/team',
    '/settings',
    '/leaderboard',
    '/syllabus',
    '/assets/css/app.css',
    '/assets/js/core.js',
    '/assets/js/notes-reader.js',
    '/assets/js/cbt-engine.js',
    '/assets/js/features.js',
    '/assets/js/print.js',
    '/favicon.svg',
    '/manifest.webmanifest',
  ];

  // Install: cache the shell
  self.addEventListener('install', (event) => {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => { /* best effort */ })
    );
    self.skipWaiting();
  });

  // Activate: clean up old caches
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
    );
    self.clients.claim();
  });

  // Fetch: cache-first for shell assets, network-first for API/pages
  self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    // API requests: try network, fall back to cache
    if (url.pathname.startsWith('/api/')) {
      event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
      );
      return;
    }

    // Shell assets: cache-first
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached || fetch(event.request).then((resp) => {
          if (resp.ok && SHELL_URLS.includes(url.pathname)) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return resp;
        }).catch(() => cached)
      )
    );
  });
})();
