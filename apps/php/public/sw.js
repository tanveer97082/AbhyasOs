/* AbhyasOS Service Worker v3 — resilient offline shell, network-first SSR pages,
   and bounded LRU caching for public read-only GET APIs only. */
(() => {
  'use strict';

  const SHELL_CACHE = 'abhyasos-shell-v3';
  const PAGES_CACHE = 'abhyasos-pages-v3';
  const DATA_CACHE = 'abhyasos-data-v1';
  const OFFLINE_CLASS_CACHE = 'abhyasos-offline-class-v1';
  const ACTIVE_CACHES = new Set([SHELL_CACHE, PAGES_CACHE, DATA_CACHE, OFFLINE_CLASS_CACHE]);

  const DATA_CACHE_MAX_ENTRIES = 40;
  const PAGE_TIMEOUT_MS = 2500;
  const OFFLINE_FALLBACK_KEY = '/__offline__';

  const SHELL_URLS = [
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-maskable-512.png',
    '/icons/apple-touch-icon.png',
    '/assets/css/dist/tokens.css',
    '/assets/css/dist/app.css',
    '/assets/js/core.js',
    '/assets/js/notes-reader.js',
    '/assets/js/cbt-engine.js',
    '/assets/js/features.js',
    '/assets/js/print.js',
    '/assets/vendor/katex/katex.min.css',
    '/assets/vendor/katex/katex.min.js',
    '/assets/vendor/katex/auto-render.min.js',
    '/assets/vendor/katex/fonts/KaTeX_Main-Regular.woff2',
    '/assets/vendor/katex/fonts/KaTeX_Main-Bold.woff2',
    '/assets/vendor/katex/fonts/KaTeX_Math-Italic.woff2',
    '/assets/vendor/katex/fonts/KaTeX_Size1-Regular.woff2',
    '/assets/vendor/katex/fonts/KaTeX_Size2-Regular.woff2',
    '/assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff2',
    '/assets/fonts/NotoNastaliqUrdu.woff2',
  ];

  const SSR_PAGES = new Set([
    '/',
    '/dashboard',
    '/notes',
    '/cbt',
    '/community',
    '/flashcards',
    '/revision',
    '/feeds',
    '/leaderboard',
    '/syllabus',
    '/analytics',
    '/ai-class',
    '/settings',
    '/team',
    '/print',
    '/privacy',
  ]);

  const SENSITIVE_API_PREFIXES = [
    '/api/auth/',
    '/api/progress',
    '/api/cbt/submit',
    '/api/quiz/',
    '/api/revision/',
    '/api/team/',
    '/api/profile',
    '/api/admin/',
    '/api/analytics/',
    '/api/settings',
    '/api/reports/',
  ];

  const PUBLIC_CATALOG_APIS = new Set([
    '/api/subjects',
    '/api/taxonomy',
    '/api/feeds/bseb-blueprint',
    '/api/papers/list',
  ]);

  const PUBLIC_API_PREFIXES = [
    '/api/notes/',
    '/api/subjects',
    '/api/taxonomy',
    '/api/chapter',
    '/api/feeds/',
    '/api/papers/',
    '/api/offline/',
  ];

  const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#10B981" />
  <title>Offline — AbhyasOS</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0; min-height: 100vh; min-height: 100dvh;
      display: grid; place-items: center; padding: 20px;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      background: #09090b; color: #f8fafc;
    }
    .card {
      max-width: 440px; width: 100%; padding: 24px; border-radius: 16px;
      background: #111318; border: 1px solid #1e2430;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }
    .pill {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      font-size: 12px; font-weight: 700; color: #10b981;
      background: rgba(16, 185, 129, 0.16); margin-bottom: 12px;
    }
    h1 { margin: 0 0 8px; font-size: 1.35rem; }
    p { margin: 0 0 16px; color: #94a3b8; line-height: 1.55; font-size: 14px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
    a, button {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 10px;
      font: inherit; font-size: 14px; font-weight: 600; text-decoration: none; cursor: pointer;
    }
    .btn-primary { background: #10b981; color: #06281e; border: 1px solid #10b981; }
    .btn-ghost { background: #181b22; color: #f8fafc; border: 1px solid #2d3748; }
  </style>
</head>
<body>
  <main class="card">
    <span class="pill">Offline Mode · ऑफ़लाइन मोड</span>
    <h1>You are currently offline</h1>
    <p>This page has not been saved for offline viewing yet. Check your connection, or open your previously visited Dashboard or Notes.</p>
    <div class="actions">
      <a class="btn-primary" href="/notes">Open Saved Notes</a>
      <a class="btn-ghost" href="/dashboard">Dashboard</a>
    </div>
  </main>
</body>
</html>`;

  function offlineHtmlResponse() {
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  function offlineJsonResponse() {
    return new Response(JSON.stringify({ ok: false, offline: true, error: 'Offline' }), {
      status: 503,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  function isSensitiveApi(pathname) {
    return SENSITIVE_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
  }

  function isPublicReadOnlyApi(pathname) {
    if (isSensitiveApi(pathname)) return false;
    return PUBLIC_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
  }

  function isStaticShellAsset(pathname) {
    return pathname.startsWith('/assets/')
      || pathname.startsWith('/icons/')
      || pathname === '/favicon.svg'
      || pathname === '/manifest.webmanifest';
  }

  function isCacheablePublicResponse(resp) {
    if (!resp || resp.status !== 200) return false;
    const cc = (resp.headers.get('cache-control') || '').toLowerCase();
    if (cc.includes('no-store') || cc.includes('private')) return false;
    return true;
  }

  async function precacheUrls(cacheName, urls) {
    const cache = await caches.open(cacheName);
    await Promise.allSettled(
      urls.map(async (u) => {
        try {
          const resp = await fetch(new Request(u, { cache: 'reload' }));
          if (resp && resp.ok && resp.status === 200) {
            await cache.put(u, resp);
          }
        } catch (_) {
          // Best effort per URL so one missing/transient resource never breaks install
        }
      })
    );
  }

  async function putBoundedLru(request, response) {
    if (!isCacheablePublicResponse(response)) return;
    try {
      const cache = await caches.open(DATA_CACHE);
      await cache.delete(request);
      await cache.put(request, response);
      const keys = await cache.keys();
      if (keys.length > DATA_CACHE_MAX_ENTRIES) {
        const overflow = keys.length - DATA_CACHE_MAX_ENTRIES;
        await Promise.all(keys.slice(0, overflow).map((k) => cache.delete(k)));
      }
    } catch (_) {
      // Ignore storage quota issues gracefully
    }
  }

  async function touchLruEntry(cache, request, response) {
    try {
      await cache.delete(request);
      await cache.put(request, response.clone());
    } catch (_) { /* ignore */ }
  }

  async function handleStaticAsset(event, url) {
    const cache = await caches.open(SHELL_CACHE);
    const isVersioned = url.pathname.startsWith('/assets/') && url.searchParams.has('v');

    if (isVersioned) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const resp = await fetch(event.request);
        if (resp && resp.status === 200) {
          await cache.put(event.request, resp.clone());
        }
        return resp;
      } catch (_) {
        return (await cache.match(url.pathname)) || Response.error();
      }
    }

    // Unversioned assets (icons, manifest, KaTeX files, fonts): Stale-While-Revalidate
    const cached = await cache.match(event.request);
    const networkPromise = fetch(event.request)
      .then(async (resp) => {
        if (resp && resp.status === 200) {
          await cache.put(event.request, resp.clone());
        }
        return resp;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(networkPromise);
      return cached;
    }
    const fresh = await networkPromise;
    return fresh || Response.error();
  }

  async function handlePublicApi(event, url) {
    const hasAuthHeader = event.request.headers.has('authorization');
    const isSyllabusScope = url.pathname === '/api/feeds/syllabus-scope';
    if (hasAuthHeader) {
      try {
        return await fetch(event.request);
      } catch (_) {
        return offlineJsonResponse();
      }
    }

    const cache = await caches.open(DATA_CACHE);
    const offlineCache = await caches.open(OFFLINE_CLASS_CACHE);
    const isCatalog = PUBLIC_CATALOG_APIS.has(url.pathname);

    if (isCatalog) {
      const cached = (await offlineCache.match(event.request)) || (await cache.match(event.request));
      const networkPromise = fetch(event.request)
        .then(async (resp) => {
          if (isCacheablePublicResponse(resp)) {
            await putBoundedLru(event.request, resp.clone());
          }
          return resp;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }
      const fresh = await networkPromise;
      return fresh || offlineJsonResponse();
    }

    // Network-first for chapter content, feeds, papers — falling back to dedicated
    // OFFLINE_CLASS_CACHE (never LRU-evicted) before DATA_CACHE.
    try {
      const resp = await fetch(event.request);
      if (isCacheablePublicResponse(resp)) {
        event.waitUntil(putBoundedLru(event.request, resp.clone()));
      } else if (isSyllabusScope) {
        // Authenticated syllabus-scope returns Cache-Control: private, no-store — ensure no cached copy lingers
        event.waitUntil(cache.delete(event.request));
      }
      return resp;
    } catch (_) {
      const offlineHit = await offlineCache.match(event.request);
      if (offlineHit) return offlineHit;
      const cached = await cache.match(event.request);
      if (cached) {
        event.waitUntil(touchLruEntry(cache, event.request, cached));
        return cached;
      }
      return offlineJsonResponse();
    }
  }

  async function handleSsrPage(event, url) {
    const cache = await caches.open(PAGES_CACHE);
    const offlineCache = await caches.open(OFFLINE_CLASS_CACHE);
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS) : null;

    try {
      const fetchInit = controller ? { signal: controller.signal } : undefined;
      const resp = await fetch(event.request, fetchInit);
      if (timer) clearTimeout(timer);
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp && resp.status === 200 && contentType.includes('text/html') && isCacheablePublicResponse(resp)) {
        event.waitUntil(cache.put(url.pathname, resp.clone()));
      }
      return resp;
    } catch (_) {
      if (timer) clearTimeout(timer);
      const cached = (await offlineCache.match(url.pathname))
        || (await cache.match(event.request))
        || (await cache.match(url.pathname));
      if (cached) return cached;
      const offlinePage = await cache.match(OFFLINE_FALLBACK_KEY);
      return offlinePage || offlineHtmlResponse();
    }
  }

  // Install: resilient per-URL precache + seed offline fallback; never skipWaiting mid-session
  self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
      await precacheUrls(SHELL_CACHE, SHELL_URLS);
      const pagesCache = await caches.open(PAGES_CACHE);
      await pagesCache.put(OFFLINE_FALLBACK_KEY, offlineHtmlResponse()).catch(() => {});
      await precacheUrls(PAGES_CACHE, ['/', '/dashboard', '/notes']);
      if (!self.registration || !self.registration.active) {
        await self.skipWaiting();
      }
    })());
  });

  // Activate: remove stale caches and claim clients
  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !ACTIVE_CACHES.has(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })());
  });

  // Explicit update trigger from page toast ("New update ready — Refresh")
  self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/__/')) return;

    // 1. API routing
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (isPublicReadOnlyApi(url.pathname)) {
        event.respondWith(handlePublicApi(event, url));
      } else {
        // Network-only for authenticated, mutating, or sensitive APIs
        event.respondWith(
          fetch(event.request).catch(() => offlineJsonResponse())
        );
      }
      return;
    }

    // 2. Static assets (/assets/*, /icons/*, favicon, manifest)
    if (isStaticShellAsset(url.pathname)) {
      event.respondWith(handleStaticAsset(event, url));
      return;
    }

    // 3. SSR HTML pages (Network-first with 2.5s timeout -> cached HTML -> offline fallback)
    if (event.request.mode === 'navigate' || SSR_PAGES.has(url.pathname)) {
      event.respondWith(handleSsrPage(event, url));
    }
  });
})();
