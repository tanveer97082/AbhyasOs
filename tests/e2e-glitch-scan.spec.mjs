import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets');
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

  for (const s of subjectsIndex) {
    const sid = s.id || s.i;
    practiceBySub[sid] = fs.readFileSync(path.join(NOTES_DIR, 'practice_bank', `${sid}.json`), 'utf8');
    chaptersBySub[sid] = (s.c || []).slice(0, 2).map((ch) =>
      JSON.parse(fs.readFileSync(path.join(NOTES_DIR, ch.f), 'utf8')),
    );
  }

  return { subjectsIndexRaw, subjectsIndex, modelPapersRaw, topicTaxonomyRaw, chaptersBySub, practiceBySub };
}

const FIXTURES = loadPortalFixtures();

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

test.describe('AbhyasOS Browser Glitch & UI Verification', () => {
  test('Web SPA boots cleanly on 360px mobile, renders all tabs & notes without overflow or raw tags', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.bottom-nav, .auth-gate', { timeout: 25000 });
    await assertNoHorizontalOverflow(page, 'Web SPA Initial Screen (360px)');

    const hasBottomNav = (await page.locator('.bottom-nav').count()) > 0;
    if (!hasBottomNav) {
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-auth-gate-360.png') });
      expect(errors, `Runtime errors detected on Web Auth Gate: ${errors.join(' | ')}`).toEqual([]);
      return;
    }

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-dashboard-360.png') });

    // Switch to Notes tab and inspect Physics chapters
    await page.locator('.bottom-tab[data-tab="notes"]').click();
    await page.waitForSelector('.a4-sheet, .subject-card, .sub-card', { timeout: 10000 });
    await assertNoHorizontalOverflow(page, 'Web Notes Tab (360px)');

    const phyBtn = page.locator('[data-subject="physics"], button:has-text("भौतिकी"), button:has-text("Physics")').first();
    if (await phyBtn.count()) {
      await phyBtn.click();
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, 'Web Physics Notes (360px)');
      await assertNoRawMathOrHtmlTagsVisible(page, 'Web Physics Notes');
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-notes-physics-360.png') });
    }

    // Switch to Revision tab
    await page.locator('.bottom-tab[data-tab="revision"]').click();
    await page.waitForTimeout(400);
    await assertNoHorizontalOverflow(page, 'Web Revision Tab (360px)');
    await assertNoRawMathOrHtmlTagsVisible(page, 'Web Revision Tab');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-revision-360.png') });

    // Switch to Tests tab
    await page.locator('.bottom-tab[data-tab="tests"]').click();
    await page.waitForTimeout(400);
    await assertNoHorizontalOverflow(page, 'Web Tests Tab (360px)');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'web-tests-360.png') });

    expect(errors, `Runtime errors detected in Web SPA: ${errors.join(' | ')}`).toEqual([]);
  });

  for (const mode of ['dashboard', 'revision', 'tests']) {
    test(`Android Portal (${mode}) renders on 412px mobile with all 7 themes & zero errors/overflow`, async ({ page }) => {
      await page.setViewportSize({ width: 412, height: 915 });
      const errors = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
      });

      await page.addInitScript((fx) => {
        const authState = {
          configured: true,
          signedIn: true,
          isAdmin: false,
          role: 'student',
          uid: 'ci_student_1',
          email: 'student@abhyasos.test',
          displayName: 'CI Student',
        };
        window.__roleChromeCalls = [];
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
          getGoogleAuthStateJson: () => JSON.stringify(authState),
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
            window.__roleChromeCalls.push([String(role || ''), Boolean(demo)]);
          },
        };
      }, FIXTURES);

      await page.goto(`/android-portal/exam_portal.html?mode=${mode}`, { waitUntil: 'load' });
      await page.waitForTimeout(400);

      const htmlLen = await page.evaluate(() => document.getElementById('app')?.innerHTML.length || 0);
      expect(htmlLen).toBeGreaterThan(1000);
      await assertNoHorizontalOverflow(page, `Android Portal ${mode} (412px)`);
      await assertNoRawMathOrHtmlTagsVisible(page, `Android Portal ${mode}`);

      // Verify all 7 themes resolve non-empty distinct background and ink tokens
      for (const themeId of ['abhyas-dark', 'abhyas-light', 'cyber', 'eye-shield', 'editorial', 'sepia', 'midnight']) {
        await page.evaluate((tid) => {
          if (typeof window.syncFromNative === 'function') {
            window.syncFromNative(JSON.stringify({ themeMode: tid }));
          } else {
            document.documentElement.setAttribute('data-theme', tid);
          }
        }, themeId);
        const colors = await page.evaluate(() => {
          const cs = getComputedStyle(document.documentElement);
          return {
            bg: cs.getPropertyValue('--bg').trim(),
            card: cs.getPropertyValue('--card').trim(),
            ink: cs.getPropertyValue('--ink').trim(),
            accent: cs.getPropertyValue('--accent').trim(),
          };
        });
        expect(colors.bg, `Missing --bg on theme ${themeId}`).not.toBe('');
        expect(colors.ink, `Missing --ink on theme ${themeId}`).not.toBe('');
        expect(colors.bg).not.toBe(colors.ink);
      }

      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `portal-${mode}-412.png`) });
      expect(errors, `Runtime errors in Android Portal (${mode}): ${errors.join(' | ')}`).toEqual([]);
    });
  }

  test('Android Portal isolates Admin chrome vs View As Student seamlessly', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript((fx) => {
      let authState = {
        configured: true,
        signedIn: true,
        isAdmin: true,
        role: 'admin',
        uid: 'ci_admin_1',
        email: 'tanveer25022@gmail.com',
        displayName: 'Tanveer Alam',
      };
      window.__roleChromeCalls = [];
      window.AndroidBridge = {
        getStudyMedium: () => 'hi',
        getActiveLanguageSubject: () => 'hindi',
        getEnabledSubjectsJson: () => JSON.stringify(['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu']),
        getDefaultPracticeMode: () => 'timed',
        getSubjectsIndexJson: () => fx.subjectsIndexRaw,
        getModelPapersJson: () => fx.modelPapersRaw,
        getTopicTaxonomyJson: () => fx.topicTaxonomyRaw,
        getAnalyticsJson: () => '{}',
        getThemeMode: () => 'abhyas-dark',
        getGoogleAuthStateJson: () => JSON.stringify(authState),
        getStudentProfileJson: () => JSON.stringify({ studentName: 'Tanveer', district: 'Patna', dailyTargetGoal: 3 }),
        getExamEnvironmentStatusJson: () => JSON.stringify({}),
        getOfflineAiModelStatusJson: () => JSON.stringify({ ready: false }),
        getOtaStatusJson: () => JSON.stringify({ bundleVersion: 'ci-test' }),
        getQuickRevisionJson: () => '{}',
        getBookmarksJson: () => '[]',
        getCompletedChaptersJson: () => '{}',
        getSavedQuestionsJson: () => '[]',
        syncCompletedTestsCount: () => {},
        syncRoleChrome: (role, demo) => {
          window.__roleChromeCalls.push([String(role || ''), Boolean(demo)]);
        },
        adminFetchDashboard: () => {},
      };
    }, FIXTURES);

    await page.goto('/android-portal/exam_portal.html?mode=dashboard', { waitUntil: 'load' });
    await page.waitForSelector('text=Admin Command Dashboard', { timeout: 10000 });
    await assertNoHorizontalOverflow(page, 'Portal Admin Dashboard (360px)');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'portal-admin-360.png') });

    const callsAfterAdmin = await page.evaluate(() => window.__roleChromeCalls);
    expect(callsAfterAdmin[callsAfterAdmin.length - 1]).toEqual(['admin', false]);

    // Click View As Student button and verify student view activates cleanly (supports en or hi label)
    await page.locator('[data-portal-view-as="student"]').first().click();
    await page.locator('text=/Viewing as Student|छात्र व्यू में देख रहे हैं/').waitFor({ state: 'visible', timeout: 5000 });
    const callsAfterStudentView = await page.evaluate(() => window.__roleChromeCalls);
    expect(callsAfterStudentView[callsAfterStudentView.length - 1]).toEqual(['student', false]);
  });
});
