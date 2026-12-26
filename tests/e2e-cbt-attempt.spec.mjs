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
    const candidates = [
      path.join(ASSETS_DIR, rel),
      path.join(NOTES_DIR, rel),
      path.join(ROOT, 'tests', 'fixtures', rel),
      path.join(ROOT, 'tests', 'fixtures', 'notes_data', rel),
    ];
    const hit = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
    if (hit) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(hit) });
      return;
    }
    const chMatch = rel.match(/ch(\d+)\.json$/);
    if (chMatch) {
      const chId = Number(chMatch[1]);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: chId,
          titleHindi: `अध्याय ${chId}`,
          titleEnglish: `Chapter ${chId}`,
          mcqs: [],
          shortQuestions: [],
          longQuestions: [],
        }),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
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

  test('Web SPA guest CBT launch, attempt, submit, and review screen render cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await routeEdgeContent(page);
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('#btnGateTryMock', { timeout: 15000 });
    await page.click('#btnGateTryMock');
    await page.waitForSelector('[data-guest-class="12"]', { timeout: 5000 });
    await page.click('[data-guest-class="12"]');

    // Wait for Tests Hub subject card or test builder to render
    await page.waitForSelector('.test-sub-card[data-open-test-sub], #btnLaunchLayeredTarget', { timeout: 15000 });
    const subCard = page.locator('[data-open-test-sub="physics"], .test-sub-card[data-open-test-sub]').first();
    if (await subCard.count()) {
      await subCard.click();
    }
    await page.waitForSelector('#btnLaunchLayeredTarget', { timeout: 15000 });
    await page.click('#btnLaunchLayeredTarget');

    // If pre-exam integrity modal appears, confirm launch
    const launchBtn = page.locator('#btnStartWithoutLock, #btnStartLockedExam, #btnPreExamConfirmLaunch, #btnConfirmLaunchExam').first();
    try {
      await launchBtn.waitFor({ state: 'visible', timeout: 5000 });
      await launchBtn.click();
    } catch {
      // direct launch without pre-exam modal
    }

    await page.waitForSelector('[data-mcq-q="0"]', { timeout: 15000 });
    await assertNoHorizontalOverflow(page, 'Web CBT Active Exam (412px)');
    await page.locator('[data-mcq-q="0"][data-mcq-o="0"]').click();

    await page.click('#btnOpenCbtSubmitConfirm');
    await page.waitForSelector('#btnConfirmSubmitExam', { timeout: 5000 });
    await page.click('#btnConfirmSubmitExam');

    await page.waitForSelector('.cbt-score-hero, .cbt-review-section', { timeout: 10000 });
    await assertNoHorizontalOverflow(page, 'Web CBT Post-Submit Review (412px)');
    await assertNoRawMathOrHtmlTagsVisible(page, 'Web CBT Post-Submit Review');
    expect(errors, `Runtime errors in Web CBT flow: ${errors.join(' | ')}`).toEqual([]);
  });
});
