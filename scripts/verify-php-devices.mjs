#!/usr/bin/env node
/**
 * Multi-Viewport Device Verification Suite for AbhyasOS PHP Portal.
 * Boots an isolated `php -S` instance against a temporary SQLite DB and runs
 * headless Chromium checks across phone, landscape, tablet, desktop, offline/SW,
 * and print media targets.
 */

if (process.platform === 'android') {
  Object.defineProperty(process, 'platform', { value: 'linux' });
}

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import('playwright');

const ROOT = process.cwd();
const TMP_BASE = process.env.TMPDIR || os.tmpdir();
const DB_PATH = path.join(TMP_BASE, `abhyasos-php-verify-${process.pid}.sqlite`);
const LOG_PATH = path.join(TMP_BASE, `abhyasos-php-verify-${process.pid}.log`);

const ROUTES_14 = [
  '/',
  '/dashboard',
  '/notes',
  '/flashcards',
  '/revision',
  '/cbt',
  '/analytics',
  '/feeds',
  '/team',
  '/settings',
  '/leaderboard',
  '/syllabus',
  '/print',
  '/admin',
];

function findChromiumExecutable() {
  const candidates = [
    process.env.CHROMIUM_BIN,
    '/data/user/0/ai.antigem/files/usr/bin/chromium-browser',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 8791;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function startPhpServer(port) {
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.rmSync(DB_PATH + suffix, { force: true }); } catch {}
  }
  const logFd = fs.openSync(LOG_PATH, 'w');
  const child = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', path.join(ROOT, 'apps/php/public')], {
    cwd: ROOT,
    env: {
      ...process.env,
      DB_SQLITE_PATH: DB_PATH,
      JWT_SECRET: 'device-verify-secret-not-for-prod',
    },
    stdio: ['ignore', logFd, logFd],
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok) return { child, baseUrl, logFd };
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  child.kill('SIGTERM');
  throw new Error(`PHP server failed to start on ${baseUrl}. Log:\n${fs.readFileSync(LOG_PATH, 'utf8')}`);
}

async function seedDismissedOnboarding(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('abhyas_cookie_consent', 'true');
      localStorage.setItem('abhyas_php_profile', JSON.stringify({ name: 'Verify Student', studentClass: 'class12' }));
      localStorage.setItem('abhyas_lang', 'en');
    } catch {}
  });
}

const port = await getFreePort();
const { child: phpProc, baseUrl, logFd } = await startPhpServer(port);
const exe = findChromiumExecutable();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

const failures = [];
function check(label, ok, detail = '') {
  if (ok) {
    console.log(`  [PASS] ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
    failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  }
}

try {
  // -------------------------------------------------------------------------
  // 1. 320x568: All 14 routes zero horizontal overflow, topbar fits, modals
  //    scrollable, KaTeX/tables scroll inside cards.
  // -------------------------------------------------------------------------
  console.log('\n[1/7] 320x568 (Compact Phone) across all 14 routes');
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() === 404) consoleErrors.push(`404 URL: ${res.url()}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Guest visits trigger an expected 401 from /api/auth/me before falling back to guest UI
        if (!txt.includes('status of 401 (Unauthorized)')) {
          consoleErrors.push(`console.error: ${txt}`);
        }
      }
    });

    for (const route of ROUTES_14) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const topbar = document.querySelector('.topbar');
        const tbRect = topbar ? topbar.getBoundingClientRect() : null;
        return {
          innerWidth: window.innerWidth,
          scrollWidth: doc.scrollWidth,
          topbarRight: tbRect ? Math.round(tbRect.right) : 0,
          topbarScrollW: topbar ? topbar.scrollWidth : 0,
        };
      });
      check(
        `320x568 ${route} no horizontal overflow`,
        metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.topbarRight <= metrics.innerWidth + 1,
        `scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}, topbarRight=${metrics.topbarRight}`
      );
    }

    // Modals scrollable at 320x568
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    await page.click('#authBtn');
    await page.waitForTimeout(150);
    const authModalInfo = await page.evaluate(() => {
      const m = document.getElementById('authModal');
      const card = m?.querySelector('.modal-card');
      if (!m || m.hidden || !card) return { open: false };
      const st = getComputedStyle(card);
      const r = card.getBoundingClientRect();
      return {
        open: true,
        overflowY: st.overflowY,
        maxH: st.maxHeight,
        rectLeft: Math.round(r.left),
        rectRight: Math.round(r.right),
        winW: window.innerWidth,
      };
    });
    check(
      '320x568 #authModal opens, fits width, and allows vertical scroll',
      authModalInfo.open && authModalInfo.rectRight <= authModalInfo.winW + 1 && (authModalInfo.overflowY === 'auto' || authModalInfo.overflowY === 'scroll'),
      JSON.stringify(authModalInfo)
    );
    await page.evaluate(() => document.getElementById('authModalClose')?.click());

    // Notes chapter load: KaTeX/tables scroll inside cards without page overflow
    await page.goto(`${baseUrl}/notes`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const sel = document.getElementById('notesSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('notesSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(300);
    await page.waitForFunction(() => {
      const r = document.getElementById('notesReader');
      return r && !r.querySelector('.empty-state') && document.querySelectorAll('.notes-prose').length > 0;
    }, null, { timeout: 8000 });
    const notesOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      proseCount: document.querySelectorAll('.notes-prose').length,
    }));
    check(
      '320x568 /notes loaded chapter has zero horizontal overflow',
      notesOverflow.scrollWidth <= notesOverflow.innerWidth + 1 && notesOverflow.proseCount > 0,
      JSON.stringify(notesOverflow)
    );
    check('320x568 zero uncaught page errors', consoleErrors.length === 0, consoleErrors.join('; '));
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 2. 360x800 & 390x844 (hasTouch: true): inputs >= 16px, touch targets >= 44px,
  //    CBT setup collapses & mobile palette drawer works.
  // -------------------------------------------------------------------------
  console.log('\n[2/7] 360x800 & 390x844 (Touch Phones)');
  for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);

    for (const route of ['/notes', '/cbt', '/settings']) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
      const inputFontCheck = await page.evaluate(() => {
        const bad = [];
        document.querySelectorAll('input, select, textarea').forEach((el) => {
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden') return;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'range' || el.type === 'hidden') return;
          const fs = parseFloat(st.fontSize);
          if (fs < 15.9) bad.push({ tag: el.tagName, id: el.id || el.name, fontSize: fs });
        });
        return bad;
      });
      check(
        `${vp.width}x${vp.height} ${route} visible inputs/selects font-size >= 16px`,
        inputFontCheck.length === 0,
        inputFontCheck.length ? JSON.stringify(inputFontCheck.slice(0, 5)) : 'all >= 16px'
      );
    }

    // Touch targets >= 44px on /dashboard topbar + bottom-nav + main buttons
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    const smallTargets = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('.topbar button, .topbar a, .bottom-nav a, .bottom-nav button, main button, main a.btn').forEach((el) => {
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.height < 43.5 || r.width < 43.5) {
          bad.push({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height), cls: el.className });
        }
      });
      return bad;
    });
    check(
      `${vp.width}x${vp.height} /dashboard touch targets >= 44px`,
      smallTargets.length === 0,
      smallTargets.length ? JSON.stringify(smallTargets.slice(0, 6)) : 'all >= 44px'
    );

    // CBT setup collapse + mobile palette drawer
    await page.goto(`${baseUrl}/cbt`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const sel = document.getElementById('cbtSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('cbtSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    await page.click('#cbtSetupForm button[type="submit"]');
    await page.waitForFunction(() => {
      const ws = document.getElementById('cbtWorkspace');
      return ws && !ws.hidden;
    }, null, { timeout: 10000 });

    const cbtMobileState = await page.evaluate(() => {
      const form = document.getElementById('cbtSetupForm');
      const toggleBtn = document.getElementById('cbtToggleSetupBtn');
      const palToggle = document.getElementById('cbtMobilePalToggle');
      return {
        formCollapsed: form?.hidden === true || form?.classList.contains('is-collapsed'),
        toggleVisible: toggleBtn ? !toggleBtn.hidden : false,
        palToggleVisible: palToggle ? getComputedStyle(palToggle).display !== 'none' : false,
      };
    });
    check(
      `${vp.width}x${vp.height} CBT setup collapses & mobile palette button visible`,
      cbtMobileState.formCollapsed && cbtMobileState.toggleVisible && cbtMobileState.palToggleVisible,
      JSON.stringify(cbtMobileState)
    );

    await page.click('#cbtMobilePalToggle');
    await page.waitForTimeout(250);
    const palOpened = await page.evaluate(() => {
      const aside = document.getElementById('cbtPaletteAside');
      const r = aside?.getBoundingClientRect();
      return {
        hasOpen: aside?.classList.contains('is-open'),
        visibleInVp: !!r && r.width > 100 && r.right > 0 && r.left < window.innerWidth,
      };
    });
    check(`${vp.width}x${vp.height} CBT mobile palette drawer opens`, palOpened.hasOpen && palOpened.visibleInVp, JSON.stringify(palOpened));
    await page.click('#cbtPalCloseBtn');
    await page.waitForTimeout(200);
    const palClosed = await page.evaluate(() => !document.getElementById('cbtPaletteAside')?.classList.contains('is-open'));
    check(`${vp.width}x${vp.height} CBT mobile palette drawer closes`, palClosed);
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 3. 844x390 (Landscape phone): .bottom-nav hidden, compact topbar
  // -------------------------------------------------------------------------
  console.log('\n[3/7] 844x390 (Landscape Phone)');
  {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    const land = await page.evaluate(() => {
      const bnav = document.querySelector('.bottom-nav');
      const topbar = document.querySelector('.topbar');
      return {
        bnavDisplay: bnav ? getComputedStyle(bnav).display : 'missing',
        topbarHeight: topbar ? Math.round(topbar.getBoundingClientRect().height) : 0,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });
    check(
      '844x390 .bottom-nav hidden & compact topbar preserves content height',
      land.bnavDisplay === 'none' && land.topbarHeight <= 60 && land.scrollWidth <= land.innerWidth + 1,
      JSON.stringify(land)
    );
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 4. 768x1024 & 1024x768 (Tablet): balanced 2-col grids & nav transitions
  // -------------------------------------------------------------------------
  console.log('\n[4/7] 768x1024 & 1024x768 (Tablets)');
  for (const vp of [{ width: 768, height: 1024 }, { width: 1024, height: 768 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    const tabletInfo = await page.evaluate(() => {
      const g2 = document.querySelector('.grid-2, .grid-cards');
      const cols = g2 ? getComputedStyle(g2).gridTemplateColumns.trim().split(/\s+/).length : 0;
      return {
        cols,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });
    check(
      `${vp.width}x${vp.height} balanced 2+ col grids & zero horizontal overflow`,
      tabletInfo.cols >= 2 && tabletInfo.scrollWidth <= tabletInfo.innerWidth + 1,
      JSON.stringify(tabletInfo)
    );

    // Nav transition check (click visible nav link: bottom-nav on 768px, top nav on 1024px)
    await page.locator('a[href="/notes"]:visible').first().click();
    await page.waitForURL('**/notes');
    check(`${vp.width}x${vp.height} nav transition /dashboard -> /notes`, page.url().endsWith('/notes'));
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 5. 1280x800 & 1600x900 (Desktop): .notes-prose <= 960px, .all-mcqs-grid 2 cols
  // -------------------------------------------------------------------------
  console.log('\n[5/7] 1280x800 & 1600x900 (Desktop)');
  for (const vp of [{ width: 1280, height: 800 }, { width: 1600, height: 900 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    await page.goto(`${baseUrl}/notes`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const sel = document.getElementById('notesSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('notesSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    await page.waitForFunction(() => {
      const r = document.getElementById('notesReader');
      return r && !r.querySelector('.empty-state') && document.querySelectorAll('.notes-prose').length > 0;
    }, null, { timeout: 8000 });
    const proseW = await page.evaluate(() => {
      const prose = document.querySelector('.notes-prose');
      return prose ? Math.round(prose.getBoundingClientRect().width) : 0;
    });
    await page.click('button[data-chapter-tab="mcqs"]');
    await page.waitForSelector('#allMcqsGrid', { timeout: 5000 });
    const desktopNotes = await page.evaluate((pw) => {
      const grid = document.getElementById('allMcqsGrid');
      const gridCols = grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length : 0;
      return { proseW: pw, gridCols, hasGrid: !!grid };
    }, proseW);
    check(
      `${vp.width}x${vp.height} .notes-prose <= 960px & .all-mcqs-grid 2 columns`,
      desktopNotes.proseW > 0 && desktopNotes.proseW <= 960 && (!desktopNotes.hasGrid || desktopNotes.gridCols === 2),
      JSON.stringify(desktopNotes)
    );
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 6. Slow 3G + 4x CPU + Offline check + SW /api/auth/me non-caching
  // -------------------------------------------------------------------------
  console.log('\n[6/7] Slow 3G + 4x CPU + Offline & Service Worker checks');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 400,
      downloadThroughput: (400 * 1024) / 8,
      uploadThroughput: (400 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    const dashUrls = [];
    page.on('request', (req) => dashUrls.push(req.url()));
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'load', timeout: 45000 });
    await page.waitForSelector('#dashSubjectsGrid .subject-card', { timeout: 25000 });

    const forbidden = dashUrls.filter((u) =>
      u.includes('notes-reader.js') || u.includes('cbt-engine.js') || u.includes('katex.min.js')
    );
    check(
      'Slow 3G + 4x CPU /dashboard does NOT fetch notes-reader.js / cbt-engine.js / katex.min.js',
      forbidden.length === 0,
      forbidden.length ? forbidden.join(', ') : 'none fetched'
    );

    // Wait for SW ready and load a chapter on /notes
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    await page.goto(`${baseUrl}/notes`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.waitForFunction(() => {
      const sel = document.getElementById('notesSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('notesSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(300);
    await page.waitForFunction(() => {
      const r = document.getElementById('notesReader');
      return r && !r.querySelector('.empty-state') && document.querySelectorAll('.notes-prose').length > 0;
    }, null, { timeout: 8000 });

    // Also hit /api/auth/me explicitly to verify SW never caches it
    await page.evaluate(async () => {
      await fetch('/api/auth/me', { credentials: 'same-origin' });
    });

    const swCacheAudit = await page.evaluate(async () => {
      const names = await caches.keys();
      let hasAuthMe = false;
      let hasChapter = false;
      for (const name of names) {
        const c = await caches.open(name);
        const reqs = await c.keys();
        for (const r of reqs) {
          if (r.url.includes('/api/auth/me')) hasAuthMe = true;
          if (r.url.includes('/api/chapter')) hasChapter = true;
        }
      }
      return { names, hasAuthMe, hasChapter };
    });
    check(
      '/api/auth/me NOT cached in SW & opened chapter cached in SW',
      !swCacheAudit.hasAuthMe && swCacheAudit.hasChapter,
      JSON.stringify(swCacheAudit)
    );

    // Go offline and verify cached chapter still renders on /notes
    await ctx.setOffline(true);
    await page.goto(`${baseUrl}/notes`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const sel = document.getElementById('notesSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('notesSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    await page.waitForFunction(() => {
      const r = document.getElementById('notesReader');
      return r && !r.querySelector('.empty-state') && document.querySelectorAll('.notes-prose').length > 0;
    }, null, { timeout: 8000 });
    const offlineOk = await page.evaluate(() => document.querySelectorAll('.notes-prose').length > 0);
    check('Offline reload of opened chapter renders from SW cache', offlineOk);
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 7. media: 'print': CBT result <h2> visible, no clipped .card, body.print-bw
  //    without filter: grayscale()
  // -------------------------------------------------------------------------
  console.log('\n[7/7] Print Media Check (CBT Result & print-bw)');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    await page.goto(`${baseUrl}/cbt`, { waitUntil: 'networkidle' });
    // Register a test student so server-scored CBT submission succeeds and renders #cbtResult
    const regOk = await page.evaluate(async () => {
      const r = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Verify Print Student',
          email: `printverify-${Date.now()}@example.com`,
          password: 'VerifyPass123!',
          class: 'class12',
          medium: 'en',
        }),
      });
      return r.ok;
    });
    assert.equal(regOk, true, 'Failed to register test user for CBT print check');
    await page.goto(`${baseUrl}/cbt`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const sel = document.getElementById('cbtSubject');
      return sel && sel.options.length > 1;
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      const sel = document.getElementById('cbtSubject');
      const phys = Array.from(sel.options).find((o) => o.value === 'physics') || sel.options[1];
      sel.value = phys.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    await page.click('#cbtSetupForm button[type="submit"]');
    await page.waitForFunction(() => {
      const ws = document.getElementById('cbtWorkspace');
      return ws && !ws.hidden;
    }, null, { timeout: 10000 });

    // Submit CBT and confirm modal to render #cbtResult
    await page.click('#cbtSubmitBtn');
    await page.waitForSelector('#cbtConfirmOkBtn:visible', { timeout: 5000 });
    await page.click('#cbtConfirmOkBtn');
    await page.waitForFunction(() => {
      const res = document.getElementById('cbtResult');
      return res && !res.hidden && !!res.querySelector('h2');
    }, null, { timeout: 10000 });

    await page.evaluate(() => document.body.classList.add('print-bw'));
    await page.emulateMedia({ media: 'print' });

    const printAudit = await page.evaluate(() => {
      const res = document.getElementById('cbtResult');
      const h2 = res?.querySelector('h2');
      const h2Style = h2 ? getComputedStyle(h2) : null;
      const h2Rect = h2 ? h2.getBoundingClientRect() : null;
      const resStyle = res ? getComputedStyle(res) : null;
      const bodyFilter = getComputedStyle(document.body).filter;
      return {
        h2Text: h2?.textContent?.trim(),
        h2Visible: !!h2Style && h2Style.display !== 'none' && h2Style.visibility !== 'hidden' && !!h2Rect && h2Rect.height > 0,
        cardOverflow: resStyle?.overflow,
        bodyFilter,
      };
    });
    check(
      'Print media: CBT result <h2> visible, .card unclipped, body.print-bw without filter:grayscale()',
      printAudit.h2Visible && printAudit.cardOverflow !== 'hidden' && !String(printAudit.bodyFilter).includes('grayscale'),
      JSON.stringify(printAudit)
    );
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // 8. /admin auth guard + authenticated JS execution, EN/HI toggle, 0 errors
  // -------------------------------------------------------------------------
  console.log('\n[8/8] Admin Panel Auth Guard & JS Execution (/admin)');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await seedDismissedOnboarding(page);
    const adminPageErrors = [];
    const adminConsoleErrors = [];
    page.on('pageerror', (err) => adminPageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() === 404) consoleErrors.push(`404 URL: ${res.url()}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (!txt.includes('status of 401 (Unauthorized)')) adminConsoleErrors.push(txt);
      }
    });

    // 1. Logged-out /admin must redirect to /dashboard (Phase 1.1 auth guard)
    await page.goto(`${baseUrl}/admin`, { waitUntil: 'networkidle' });
    check(
      'Logged-out /admin redirects to /dashboard',
      new URL(page.url()).pathname === '/dashboard',
      page.url()
    );

    // 2. Claim super_admin on temporary DB and open /admin
    const claimOk = await page.evaluate(async () => {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Verify Admin',
          email: 'verify-admin@example.com',
          password: 'VerifyPassword123!',
        }),
      });
      const j = await res.json();
      return !!j.ok;
    });
    check('Super admin claimed for /admin verification', claimOk);

    await page.goto(`${baseUrl}/admin`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const title = document.getElementById('wpSectionTitle');
      const dash = document.getElementById('wpGlanceGrid');
      return title && dash && dash.querySelectorAll('.wp-kpi').length >= 8;
    }, null, { timeout: 8000 });

    const beforeLang = await page.evaluate(() => ({
      langBtn: document.getElementById('wpLangToggle')?.textContent?.trim(),
      title: document.getElementById('wpSectionTitle')?.textContent?.trim(),
      kpiCount: document.querySelectorAll('#wpGlanceGrid .wp-kpi').length,
      authLabel: document.getElementById('wpAuthBtnLabel')?.textContent?.trim(),
    }));

    await page.click('#wpLangToggle');
    await page.waitForTimeout(100);

    const afterLang = await page.evaluate(() => ({
      langBtn: document.getElementById('wpLangToggle')?.textContent?.trim(),
      title: document.getElementById('wpSectionTitle')?.textContent?.trim(),
      authLabel: document.getElementById('wpAuthBtnLabel')?.textContent?.trim(),
    }));

    check(
      '/admin boots cleanly for super_admin, renders 8 KPIs, and toggles EN/HI UI',
      beforeLang.kpiCount === 8 && beforeLang.title === 'Dashboard' && afterLang.title === 'डैशबोर्ड',
      JSON.stringify({ beforeLang, afterLang })
    );
    check('/admin zero uncaught page errors', adminPageErrors.length === 0, adminPageErrors.join('; '));
    check('/admin zero console.error messages', adminConsoleErrors.length === 0, adminConsoleErrors.join('; '));
    await ctx.close();
  }
} finally {
  await browser.close();
  phpProc.kill('SIGTERM');
  fs.closeSync(logFd);
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.rmSync(DB_PATH + suffix, { force: true }); } catch {}
  }
  try { fs.rmSync(LOG_PATH, { force: true }); } catch {}
}

console.log(`\n=== PHP Multi-Viewport Verification Summary: ${failures.length} failure(s) ===`);
if (failures.length > 0) {
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
