#!/usr/bin/env node
/**
 * Auto-fetch official JEE notifications + PYQ paper links.
 *
 * Sources (official only):
 *  - JEE (Main): https://jeemain.nta.nic.in/  (NTA public-notices & question-paper categories)
 *  - JEE (Advanced) archive: https://jeeadv.ac.in/archive.html (2007-2026 papers)
 *
 * Output (merged, never wipes good data on a failed source):
 *  - apps/web/public/notes_data/jee_official_feed.json
 *  - apps/android/app/src/main/assets/notes_data/jee_official_feed.json
 *
 * Run manually:  node scripts/fetch-jee-official.mjs
 * Scheduled:     .github/workflows/jee-official-sync.yml (daily)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_PUBLIC = path.join(ROOT, 'apps', 'web', 'public', 'notes_data', 'jee_official_feed.json');
const OUT_ANDROID = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data', 'jee_official_feed.json');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AbhyasOS-JEE-Sync/1.0';
const TIMEOUT_MS = 20000;
const CURRENT_YEAR = new Date().getFullYear();

function cleanText(s) {
  return String(s || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchText(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function absolute(base, href) {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

/** Parse all <a href>text</a> pairs from an HTML document. */
function parseAnchors(html, base) {
  const out = [];
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = m[1].trim();
    const text = cleanText(m[2]);
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    out.push({ url: absolute(base, href), title: text });
  }
  return out;
}

function dedupeByUrl(items) {
  const seen = new Set();
  return items.filter((it) => {
    if (!it.url || seen.has(it.url)) return false;
    seen.add(it.url);
    return true;
  });
}

function loadExisting() {
  for (const p of [OUT_PUBLIC, OUT_ANDROID]) {
    try {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      /* ignore corrupt cache */
    }
  }
  return null;
}

/** JEE Advanced archive: walk year headings + Paper links in document order. */
function parseAdvancedArchive(html, base) {
  const papers = [];
  const tokenRe = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|([^<]+)/gi;
  let currentYear = null;
  let currentLang = 'English';
  let m;
  while ((m = tokenRe.exec(html)) !== null) {
    if (m[3] !== undefined) {
      const text = cleanText(m[3]);
      const yearMatch = text.match(/\b(20\d\d)\b/);
      if (yearMatch && /JEE|Advanced|AAT/i.test(text)) currentYear = Number(yearMatch[1]);
      if (text === 'English' || text === 'Hindi') currentLang = text;
      continue;
    }
    const href = m[1];
    const label = cleanText(m[2]);
    if (!/\.pdf($|\?)/i.test(href)) continue;
    if (!/paper|aat/i.test(label)) continue;
    if (!currentYear) continue;
    const absUrl = absolute(base, href);
    const langFromUrl = /hindi/i.test(absUrl) ? 'Hindi' : /english/i.test(absUrl) ? 'English' : currentLang;
    papers.push({
      year: currentYear,
      language: langFromUrl,
      label: label || 'Paper',
      url: absUrl,
    });
  }
  return dedupeByUrl(papers);
}

function classifyMainPdf(title) {
  return /shift|question|paper|b\.?\s*tech|b\.?\s*arch/i.test(title) ? 'paper' : 'notice';
}

async function fetchMainFeed(sources) {
  const homeUrl = 'https://jeemain.nta.nic.in/';
  const notifications = [];
  const mainPapers = [];

  // 1) Homepage notices (score/result/admit links are not PDFs; keep public-notice PDFs below)
  let homeHtml = '';
  try {
    homeHtml = await fetchText(homeUrl);
    sources.push({ name: 'JEE Main (NTA) homepage', url: homeUrl, status: 'ok' });
  } catch (err) {
    sources.push({ name: 'JEE Main (NTA) homepage', url: homeUrl, status: 'error', error: String(err && err.message || err) });
  }

  // 2) Discover/probe year categories for notices + question papers (NTA era 2019+;
  // older years are probed too and simply skipped when absent).
  const years = [];
  for (let y = 2013; y <= CURRENT_YEAR + 1; y += 1) years.push(y);
  // Homepage may link a current category explicitly — always include those years too.
  const discovered = new Set(years);
  for (const mm of homeHtml.matchAll(/document-category\/(\d{4})-/gi)) discovered.add(Number(mm[1]));

  for (const year of [...discovered].sort((a, b) => b - a)) {
    for (const kind of ['public-notices', 'question-papers']) {
      const url = `https://jeemain.nta.nic.in/document-category/${year}-${kind}/`;
      let html;
      try {
        html = await fetchText(url);
      } catch {
        continue;
      }
      const anchors = parseAnchors(html, url).filter((a) => /\.pdf($|\?)/i.test(a.url));
      for (const a of anchors) {
        const title = a.title || `JEE Main ${year} ${kind}`;
        if (classifyMainPdf(title) === 'paper' || kind === 'question-papers') {
          mainPapers.push({ year, title, url: a.url });
        } else {
          notifications.push({ year, title, url: a.url, source: `JEE Main Public Notices ${year}` });
        }
      }
    }
  }

  // 3) Homepage PDF links as a fallback for notices.
  if (homeHtml) {
    for (const a of parseAnchors(homeHtml, homeUrl)) {
      if (/\.pdf($|\?)/i.test(a.url) && classifyMainPdf(a.title) === 'notice' && a.title) {
        notifications.push({ year: CURRENT_YEAR, title: a.title, url: a.url, source: 'JEE Main (NTA)' });
      }
    }
  }

  return { notifications: dedupeByUrl(notifications), mainPapers: dedupeByUrl(mainPapers) };
}

async function main() {
  const sources = [];
  const existing = loadExisting();
  let notifications = existing && Array.isArray(existing.notifications) ? existing.notifications : [];
  let mainPapers = existing && Array.isArray(existing.mainPapers) ? existing.mainPapers : [];
  let advancedPapers = existing && Array.isArray(existing.advancedPapers) ? existing.advancedPapers : [];

  // JEE Advanced official archive
  const advUrl = 'https://jeeadv.ac.in/archive.html';
  try {
    const html = await fetchText(advUrl);
    const parsed = parseAdvancedArchive(html, advUrl);
    if (parsed.length > 0) advancedPapers = parsed;
    sources.push({ name: 'JEE Advanced archive (official)', url: advUrl, status: parsed.length ? 'ok' : 'empty', count: parsed.length });
  } catch (err) {
    sources.push({ name: 'JEE Advanced archive (official)', url: advUrl, status: 'error', error: String(err && err.message || err) });
  }

  // JEE Main official notices + question papers
  try {
    const mainFeed = await fetchMainFeed(sources);
    if (mainFeed.notifications.length > 0) notifications = mainFeed.notifications;
    if (mainFeed.mainPapers.length > 0) mainPapers = mainFeed.mainPapers;
    sources.push({
      name: 'JEE Main notifications/papers (NTA categories)',
      url: 'https://jeemain.nta.nic.in/',
      status: mainFeed.notifications.length || mainFeed.mainPapers.length ? 'ok' : 'empty',
      count: mainFeed.notifications.length + mainFeed.mainPapers.length,
    });
  } catch (err) {
    sources.push({ name: 'JEE Main notifications/papers (NTA categories)', url: 'https://jeemain.nta.nic.in/', status: 'error', error: String(err && err.message || err) });
  }

  const feed = {
    version: 1,
    generatedAt: new Date().toISOString(),
    history: {
      jeeMain: 'AIEEE 2002-2012, renamed JEE (Main) in 2013 (first JEE Main exam 2013)',
      jeeAdvanced: 'IIT-JEE first conducted 1961, renamed JEE (Advanced) in 2013 (official online archive 2007-present)',
      coverageNote: 'This feed links official papers/notifications only. Pre-2007 Advanced and pre-2019 Main papers are not published in the official online archives above.',
    },
    notifications,
    advancedPapers: advancedPapers.sort((a, b) => b.year - a.year),
    mainPapers: mainPapers.sort((a, b) => b.year - a.year),
    sources,
  };

  for (const out of [OUT_PUBLIC, OUT_ANDROID]) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(feed, null, 2) + '\n', 'utf8');
    console.log(`[jee-sync] wrote ${path.relative(ROOT, out)}`);
  }
  console.log(
    `[jee-sync] notifications=${feed.notifications.length} advancedPapers=${feed.advancedPapers.length} mainPapers=${feed.mainPapers.length}`,
  );
  for (const s of sources) console.log(`[jee-sync] ${s.status.toUpperCase()} ${s.name} ${s.error ? '(' + s.error + ')' : ''}`);
}

main().catch((err) => {
  console.error('[jee-sync] ERROR:', err);
  process.exit(1);
});
