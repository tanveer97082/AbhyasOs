import { test, expect } from '@playwright/test';

// Firebase is lazy (docs/BUNDLE-SPLIT-PLAN.md Phase 1) and split by feature:
// the auth-only boot path must load vendor-firebase-auth without ever
// requesting vendor-firebase-firestore. Firestore is reserved for real
// database work (profile sync, snapshot listeners, progress writes) that only
// happens after sign-in.
const VENDOR_FIREBASE_RE = /vendor-firebase-[^/]+\.js$/;
const VENDOR_FIREBASE_AUTH_RE = /vendor-firebase-auth-[^/]+\.js$/;
const VENDOR_FIREBASE_FIRESTORE_RE = /vendor-firebase-firestore-[^/]+\.js$/;

test.describe('Lazy Firebase init (auth vs Firestore split)', () => {
  test('vendor-firebase is not preloaded and is fetched lazily after boot', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    const firebaseRequest = page.waitForRequest(
      (req) => VENDOR_FIREBASE_RE.test(new URL(req.url()).pathname),
      { timeout: 20000 },
    );

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.auth-gate, .bottom-nav', { timeout: 25000 });

    // No modulepreload (or eager script tag) may reference any SDK chunk.
    const preloaded = await page.evaluate(() => {
      const hrefs = Array.from(document.querySelectorAll('link[rel="modulepreload"]')).map(
        (l) => l.getAttribute('href') || '',
      );
      const scripts = Array.from(document.querySelectorAll('script[src]')).map(
        (s) => s.getAttribute('src') || '',
      );
      return [...hrefs, ...scripts].filter((h) => h.includes('vendor-firebase'));
    });
    expect(preloaded, 'vendor-firebase must not be referenced by the HTML shell').toEqual([]);

    // ...but the lazy auth-listener import must still pull the auth chunk in.
    await firebaseRequest;
    expect(errors, `Runtime errors during lazy Firebase boot: ${errors.join(' | ')}`).toEqual([]);
  });

  test('signed-out boot requests the auth chunk but never the Firestore chunk', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    const firebaseRequests = [];
    page.on('request', (req) => {
      const pathname = new URL(req.url()).pathname;
      if (VENDOR_FIREBASE_RE.test(pathname)) firebaseRequests.push(pathname);
    });

    const authRequest = page.waitForRequest(
      (req) => VENDOR_FIREBASE_AUTH_RE.test(new URL(req.url()).pathname),
      { timeout: 20000 },
    );

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.auth-gate, .bottom-nav', { timeout: 25000 });

    // The auth listener boots Auth...
    await authRequest;
    // ...and nothing in a signed-out session may reach for the database. The
    // boot-time snapshot listeners only attach after sign-in, so give any
    // stray deferred import a moment to show up before asserting.
    await page.waitForTimeout(2000);

    const firestoreRequests = firebaseRequests.filter((pathname) =>
      VENDOR_FIREBASE_FIRESTORE_RE.test(pathname),
    );
    expect(
      firestoreRequests,
      'signed-out boot must not request vendor-firebase-firestore',
    ).toEqual([]);
    expect(errors, `Runtime errors during auth-only boot: ${errors.join(' | ')}`).toEqual([]);
  });

  test('shell renders and stays interactive when vendor-firebase cannot load', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    let blocked = 0;
    await page.route(VENDOR_FIREBASE_RE, async (route) => {
      blocked += 1;
      await route.abort();
    });

    await page.goto('/', { waitUntil: 'load' });

    // The signed-out gate (or guest nav) must paint even with the SDK dead.
    await page.waitForSelector('.auth-gate, .bottom-nav', { timeout: 25000 });
    expect(await page.locator('.auth-gate, .bottom-nav').count()).toBeGreaterThan(0);

    // Give the deferred auth listener a moment to hit the blocked chunk.
    await page.waitForTimeout(1500);
    expect(blocked, 'expected the lazy SDK import to be attempted').toBeGreaterThan(0);

    // No unhandled runtime errors: the loader failure is caught and the app
    // degrades to signed-out/local mode exactly like an unconfigured build.
    expect(errors, `Unhandled errors with Firebase blocked: ${errors.join(' | ')}`).toEqual([]);
  });
});
