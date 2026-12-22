import { test, expect } from '@playwright/test';

// Phase 1 of docs/BUNDLE-SPLIT-PLAN.md: the Firebase SDK must never be
// modulepreloaded with the HTML shell, must still load on first cloud need,
// and the app shell must keep rendering when the SDK chunk cannot load.
const VENDOR_FIREBASE_RE = /vendor-firebase-[^/]+\.js$/;

test.describe('Lazy Firebase init (bundle split Phase 1)', () => {
  test('vendor-firebase is not preloaded and is fetched lazily after boot', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    const firebaseRequest = page.waitForRequest(
      (req) => VENDOR_FIREBASE_RE.test(new URL(req.url()).pathname),
      { timeout: 20000 },
    );

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.auth-gate, .bottom-nav', { timeout: 25000 });

    // No modulepreload (or eager script tag) may reference the SDK chunk.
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

    // ...but the lazy auth-listener import must still pull it in.
    await firebaseRequest;
    expect(errors, `Runtime errors during lazy Firebase boot: ${errors.join(' | ')}`).toEqual([]);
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
