import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets');
const NOTES_DIR = path.join(ASSETS_DIR, 'notes_data');
const SCREENSHOTS_DIR = path.join(ROOT, 'playwright-artifacts', 'screenshots');

fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

function loadPortalFixtures() {
  const subjectsIndexRaw = fs.readFileSync(path.join(NOTES_DIR, 'subjects_index.json'), 'utf8');
  const subjectsIndex = JSON.parse(subjectsIndexRaw);
  const modelPapersRaw = fs.readFileSync(path.join(NOTES_DIR, 'model_papers', 'index.json'), 'utf8');
  const topicTaxonomyRaw = fs.readFileSync(path.join(NOTES_DIR, 'topic_taxonomy.json'), 'utf8');
  const chaptersBySub = {};
  const practiceBySub = {};

  // Post-seed-shrink: chapter/practice bodies are no longer bundled in APK
  // assets (they ship via Offline Library packs / live Worker). Fall back to
  // committed fixtures (extracted from pre-shrink git history) where the
  // local asset copy is absent; skip silently if neither exists.
  const FIXTURES_DIR = path.join(ROOT, 'tests', 'fixtures', 'notes_data');
  const readFixture = (rel) => {
    const local = path.join(NOTES_DIR, rel);
    if (fs.existsSync(local)) return fs.readFileSync(local, 'utf8');
    const fixture = path.join(FIXTURES_DIR, rel);
    if (fs.existsSync(fixture)) return fs.readFileSync(fixture, 'utf8');
    return null;
  };

  for (const s of subjectsIndex) {
    const sid = s.id || s.i;
    practiceBySub[sid] = readFixture(path.join('practice_bank', `${sid}.json`)) || '[]';
    chaptersBySub[sid] = (s.c || []).slice(0, 2).map((ch) => {
      const raw = readFixture(ch.f);
      return raw ? JSON.parse(raw) : null;
    }).filter(Boolean);
  }

  return { subjectsIndexRaw, subjectsIndex, modelPapersRaw, topicTaxonomyRaw, chaptersBySub, practiceBySub };
}

const FIXTURES = loadPortalFixtures();

async function routeEdgeContent(page) {
  await page.route('https://abhyasos.dpdns.org/**', async (route) => {
    const url = new URL(route.request().url());
    const rel = url.pathname.replace(/^\/(?:api\/content|r2)\//, '');
    const file = path.join(ASSETS_DIR, rel);
    const fixtureFile = path.join(ROOT, 'tests', 'fixtures', rel);
    if (fs.existsSync(file)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(file) });
    } else if (fs.existsSync(fixtureFile)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(fixtureFile) });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected on ${label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function assertNoRawMathOrHtmlTagsVisible(page, label) {
  const rawLeak = await page.evaluate(() => {
    const text = (document.body?.innerText || '').slice(0, 80000);
    const bad = [
      /<span\s+class=['"]?math-(?:vec|frac|num|den)/i,
      /&lt;(?:sup|sub|span|div)\b/i,
      /<\s*sup\s*>|<\s*sub\s*>/i,
    ];
    for (const re of bad) {
      const m = text.match(re);
      if (m) return m[0];
    }
    return null;
  });
  expect(rawLeak, `Escaped/raw HTML or math tag leaked as visible text on ${label}: ${rawLeak}`).toBeNull();
}

test.describe('AbhyasOS Dashboard → Chapter → Notes Flow', () => {
  test('Web SPA dashboard opens a subject chapter and renders notes without overflow/raw tags', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.bottom-nav, .auth-gate', { timeout: 25000 });

    const hasBottomNav = (await page.locator('.bottom-nav').count()) > 0;
    if (!hasBottomNav) {
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-auth-gate-dashboard-notes-390.png') });
      expect(errors, `Runtime errors detected on Web Auth Gate: ${errors.join(' | ')}`).toEqual([]);
      return;
    }

    // 1. Dashboard loads
    await assertNoHorizontalOverflow(page, 'Web Dashboard (390px)');
    await assertNoRawMathOrHtmlTagsVisible(page, 'Web Dashboard');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-dashboard-notes-390.png') });

    // 2. Open Notes tab
    await page.locator('.bottom-tab[data-tab="notes"]').click();
    await page.waitForSelector('.a4-sheet, .subject-card, .sub-card', { timeout: 10000 });
    await assertNoHorizontalOverflow(page, 'Web Notes Tab (390px)');

    // 3. Open a subject chapter (Physics if available, else first subject card)
    const phyBtn = page.locator('[data-subject="physics"], button:has-text("भौतिकी"), button:has-text("Physics")').first();
    if (await phyBtn.count()) {
      await phyBtn.click();
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, 'Web Subject Chapters (390px)');
      await assertNoRawMathOrHtmlTagsVisible(page, 'Web Subject Chapters');
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-subject-chapters-390.png') });
    }

    expect(errors, `Runtime errors detected in dashboard→notes flow: ${errors.join(' | ')}`).toEqual([]);
  });
});
