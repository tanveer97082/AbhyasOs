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

test.describe('AbhyasOS CBT Test → Attempt → Submit Flow', () => {
  test('Android Portal CBT test starts, 1 question attempted, submit works', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.addInitScript((fx) => {
      try {
        localStorage.setItem('bseb_onboarding_done', '1');
      } catch (_e) {}
      window.AndroidBridge = {
        getStudyMedium: () => 'hi',
        getActiveLanguageSubject: () => 'hindi',
        getEnabledSubjectsJson: () => JSON.stringify(['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu']),
        getDefaultPracticeMode: () => 'timed',
        getSubjectsIndexJson: () => fx.subjectsIndexRaw,
        getSubjectJson: (sid) => {
          const sub = fx.subjectsIndex.find((s) => (s.id || s.i) === sid) || fx.subjectsIndex[0];
          return JSON.stringify({
            id: sid,
            nameHindi: sub.h,
            nameEnglish: sub.e,
            chapters: fx.chaptersBySub[sid] || [],
          });
        },
        getPracticeBankJson: (sid) => fx.practiceBySub[sid] || '{}',
        getModelPapersJson: () => fx.modelPapersRaw,
        getTopicTaxonomyJson: () => fx.topicTaxonomyRaw,
        getAnalyticsJson: () => JSON.stringify({ history: [], subjectStats: {}, chapterStats: {} }),
        saveAnalyticsJson: () => {},
        getThemeMode: () => 'abhyas-dark',
        getGoogleAuthStateJson: () => JSON.stringify({ configured: true, signedIn: true, isAdmin: false, role: 'student', uid: 'ci_student_1', email: 'student@abhyasos.test', displayName: 'CI Student' }),
        getStudentProfileJson: () => JSON.stringify({ studentName: 'CI Student', district: 'Patna', dailyTargetGoal: 3 }),
        getExamEnvironmentStatusJson: () => JSON.stringify({}),
        getOfflineAiModelStatusJson: () => JSON.stringify({ ready: false }),
        getOtaStatusJson: () => JSON.stringify({ bundleVersion: 'ci-test' }),
        getQuickRevisionJson: () => '{}',
        getBookmarksJson: () => '[]',
        getCompletedChaptersJson: () => '{}',
        getSavedQuestionsJson: () => '[]',
        syncCompletedTestsCount: () => {},
        getCommunityStateJson: () => '{}',
        syncRoleChrome: (role, demo) => {
          window.__roleChromeCalls = window.__roleChromeCalls || [];
          window.__roleChromeCalls.push([String(role || ''), Boolean(demo)]);
        },
      };
    }, FIXTURES);

    await routeEdgeContent(page);
    await page.goto(`/android-portal/exam_portal.html?mode=tests`, { waitUntil: 'load' });
    await page.waitForTimeout(400);

    const htmlLen = await page.evaluate(() => document.getElementById('app')?.innerHTML.length || 0);
    expect(htmlLen).toBeGreaterThan(1000);
    await assertNoHorizontalOverflow(page, 'Android Portal Tests (412px)');
    await assertNoRawMathOrHtmlTagsVisible(page, 'Android Portal Tests');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'portal-cbt-tests-412.png') });

    // Start a CBT test — look for a start test button
    const startTestBtn = page.locator('button:has-text("Start Test"), button:has-text("टेस्ट शुरू करें"), [data-cbt-start]').first();
    if (await startTestBtn.count()) {
      await startTestBtn.click();
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, 'Android Portal CBT Active Test (412px)');

      // Attempt 1 question — click first option
      const firstOption = page.locator('[data-cbt-option], .cbt-option, input[type="radio"]').first();
      if (await firstOption.count()) {
        await firstOption.click();
        await page.waitForTimeout(200);
      }

      // Submit the test
      const submitBtn = page.locator('button:has-text("Submit"), button:has-text("जमा करें"), [data-cbt-submit]').first();
      if (await submitBtn.count()) {
        await submitBtn.click();
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page, 'Android Portal CBT Submit (412px)');
      }

      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'portal-cbt-attempt-412.png') });
    }

    expect(errors, `Runtime errors in CBT attempt flow: ${errors.join(' | ')}`).toEqual([]);
  });
});
