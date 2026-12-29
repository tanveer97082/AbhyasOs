#!/usr/bin/env node
/**
 * Auto-fetch official NEET (UG) notifications + question-paper links.
 *
 * Source (official only): https://neet.nta.nic.in/
 *   - Homepage public notices
 *   - Archive (document-category/archive, paginated) — question papers (QP sets),
 *     answer keys and notices published by NTA (NTA era: 2019-present).
 *
 * Output (merged, never wipes good data on a failed source):
 *   - apps/android/app/src/main/assets/notes_data/neet_official_feed.json
 *
 * History for context: AIPMT (CBSE) ran from the late 1980s to 2015 (2014-15),
 * NEET-UG was first held in 2013 (CBSE 2013-2018), NTA conducts NEET since 2019.
 * Pre-2019 papers have no official online archive on the NTA site.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_ANDROID = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data', 'neet_official_feed.json');
const OUT_PHP = path.join(ROOT, 'apps', 'php', 'data', 'notes_data', 'neet_official_feed.json');
const BASE = 'https://neet.nta.nic.in';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AbhyasOS-NEET-Sync/1.0';
const TIMEOUT_MS = 20000;
const MAX_ARCHIVE_PAGES = 40;

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  hellip: '…', bull: '•', middot: '·', deg: '°', copy: '©', reg: '®',
};

function decodeHtmlEntities(input) {
  let cur = String(input || '');
  for (let pass = 0; pass < 4; pass += 1) {
    const next = cur
      .replace(/&#(\d+);/g, (_, dec) => {
        const cp = Number(dec);
        return cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : _;
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const cp = parseInt(hex, 16);
        return cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : _;
      })
      .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
    if (next === cur) break;
    cur = next;
  }
  return cur;
}

function cleanText(s) {
  return decodeHtmlEntities(
    String(s || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isViewStubTitle(title) {
  const t = String(title || '').trim();
  return !t || /^(?:view|download|click\s*here)\s*(?:\([^)]*\))?\s*$/i.test(t) || /^title\s+date/i.test(t);
}

function resolveNoticeYear(title, url, fallbackYear) {
  const t = String(title || '');
  const u = String(url || '');
  const examMatch = t.match(/\b(?:NEET|NTA)[\s\-–—()A-Za-z]*(202[0-9]|203[0-5])\b/i)
    || t.match(/\b(202[0-9]|203[0-5])\s*(?:Session|Re-?Exam|Result|Admit|Bulletin|Syllabus)\b/i);
  if (examMatch) return Number(examMatch[1]);
  const uploadMatch = u.match(/\/uploads\/(20\d{2})\//);
  if (uploadMatch) return Number(uploadMatch[1]);
  const anyYear = t.match(/\b(202[0-9]|203[0-5])\b/);
  if (anyYear) return Number(anyYear[1]);
  return fallbackYear || null;
}

function disambiguateTitle(rawTitle, year) {
  const clean = cleanText(rawTitle);
  if (/^(?:f\.?a\.?q\.?s?|information bulletin|syllabus|public notice)$/i.test(clean)) {
    return year ? `NEET (UG) ${year} — ${clean}` : `NEET (UG) — ${clean}`;
  }
  return clean;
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

function dedupeByUrl(items) {
  const seen = new Set();
  return items.filter((it) => {
    if (!it.url || seen.has(it.url)) return false;
    seen.add(it.url);
    return true;
  });
}

function loadExisting() {
  for (const p of [OUT_ANDROID, OUT_PHP]) {
    try {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      /* ignore corrupt cache */
    }
  }
  return null;
}

/** Parse archive table rows: title cell + PDF View/Download link. */
function parseArchiveRows(html, base) {
  const rows = [];
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const rowHtml = m[1];
    const hrefMatch = rowHtml.match(/href="([^"]+\.pdf(?:\?[^"]*)?)"/i);
    if (!hrefMatch) continue;
    const url = absolute(base, decodeHtmlEntities(hrefMatch[1]));
    let title = cleanText(rowHtml);
    title = title.replace(/Accessible Version\s*:?\s*(?:View|Download)\s*\([^)]*\)\s*$/i, '').trim();
    title = title.replace(/\b(?:View|Download)\s*\([^)]*\)\s*$/i, '').trim();
    if (isViewStubTitle(title)) continue;
    rows.push({
      title,
      year: resolveNoticeYear(title, url, null),
      url,
    });
  }
  return rows;
}

function parseAnchors(html, base) {
  const out = [];
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = decodeHtmlEntities(m[1].trim());
    const text = cleanText(m[2]);
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    if (isViewStubTitle(text)) continue;
    out.push({ url: absolute(base, href), title: text });
  }
  return out;
}

function isQuestionPaperTitle(title) {
  return /\bQP\b|question paper/i.test(title);
}

async function main() {
  const sources = [];
  const existing = loadExisting();
  let notifications = existing && Array.isArray(existing.notifications) ? existing.notifications : [];
  let papers = existing && Array.isArray(existing.papers) ? existing.papers : [];

  const fetchedNotifications = [];
  const fetchedPapers = [];

  // 1) Homepage public notices (PDF links) + homepage-linked year category
  //    (document-category/<slug>/ — carries the latest papers & notices, like JEE Main)
  try {
    const homeHtml = await fetchText(`${BASE}/`);
    sources.push({ name: 'NEET (NTA) homepage', url: `${BASE}/`, status: 'ok' });
    for (const a of parseAnchors(homeHtml, `${BASE}/`)) {
      if (!/\.pdf($|\?)/i.test(a.url) || !a.title) continue;
      if (!/notice|admit|answer key|result|score|bulletin|advisory|faq|information/i.test(a.title)) continue;
      const ym = a.title.match(/\b(20\d\d)\b/);
      fetchedNotifications.push({ title: a.title, url: a.url, year: ym ? Number(ym[1]) : null, source: 'NEET (NTA)' });
    }
    const categorySlugs = new Set([...homeHtml.matchAll(/document-category\/([^"/]+)\//gi)].map((mm) => mm[1]));
    for (const slug of categorySlugs) {
      if (/archive/i.test(slug)) continue;
      const catUrl = `${BASE}/document-category/${slug}/`;
      try {
        const catHtml = await fetchText(catUrl);
        const catYearMatch = slug.match(/\b(20\d\d)\b/);
        const catYear = catYearMatch ? Number(catYearMatch[1]) : null;
        for (const row of parseArchiveRows(catHtml, catUrl)) {
          const yr = resolveNoticeYear(row.title, row.url, catYear);
          const title = disambiguateTitle(row.title, yr);
          const entry = { title, url: row.url, year: yr };
          if (isQuestionPaperTitle(title)) fetchedPapers.push({ year: entry.year, title: entry.title, url: entry.url });
          else fetchedNotifications.push({ ...entry, source: 'NEET (NTA) category' });
        }
        // Anchor fallback (rows without table markup)
        for (const a of parseAnchors(catHtml, catUrl)) {
          if (!/\.pdf($|\?)/i.test(a.url) || isViewStubTitle(a.title)) continue;
          const yr = resolveNoticeYear(a.title, a.url, catYear);
          const title = disambiguateTitle(a.title, yr);
          const entry = { title, url: a.url, year: yr };
          if (isQuestionPaperTitle(title)) fetchedPapers.push({ year: entry.year, title: entry.title, url: entry.url });
          else fetchedNotifications.push({ ...entry, source: 'NEET (NTA) category' });
        }
        sources.push({ name: `NEET (NTA) category ${slug}`, url: catUrl, status: 'ok' });
      } catch (err) {
        sources.push({ name: `NEET (NTA) category ${slug}`, url: catUrl, status: 'error', error: String((err && err.message) || err) });
      }
    }
  } catch (err) {
    sources.push({ name: 'NEET (NTA) homepage', url: `${BASE}/`, status: 'error', error: String((err && err.message) || err) });
  }

  // 2) Paginated official archive (question papers + notices/keys)
  let pagesOk = 0;
  const seenTitles = new Set();
  for (let page = 1; page <= MAX_ARCHIVE_PAGES; page += 1) {
    const url = page === 1 ? `${BASE}/document-category/archive/` : `${BASE}/document-category/archive/page/${page}/`;
    let html;
    try {
      html = await fetchText(url);
    } catch {
      break;
    }
    const rows = parseArchiveRows(html, url);
    if (rows.length === 0) break;
    const firstTitle = rows[0].title;
    if (pagesOk > 0 && seenTitles.has(firstTitle)) break; // pagination looped back
    pagesOk += 1;
    let fresh = 0;
    for (const row of rows) {
      seenTitles.add(row.title);
      fresh += 1;
      if (isQuestionPaperTitle(row.title)) {
        fetchedPapers.push({ year: row.year, title: row.title, url: row.url });
      } else {
        fetchedNotifications.push({ title: row.title, url: row.url, year: row.year, source: 'NEET Archive (NTA)' });
      }
    }
    if (fresh === 0) break;
  }
  sources.push({
    name: 'NEET official archive (NTA)',
    url: `${BASE}/document-category/archive/`,
    status: pagesOk > 0 ? 'ok' : 'error',
    count: pagesOk,
  });

  if (fetchedNotifications.length > 0) notifications = dedupeByUrl(fetchedNotifications);
  if (fetchedPapers.length > 0) papers = dedupeByUrl(fetchedPapers);

  notifications = dedupeByUrl(
    notifications
      .map((it) => {
        if (!it || !it.url) return null;
        const raw = cleanText(it.title || '');
        if (isViewStubTitle(raw)) return null;
        const yr = resolveNoticeYear(raw, it.url, it.year);
        return { ...it, year: yr, title: disambiguateTitle(raw, yr), source: cleanText(it.source || '') };
      })
      .filter(Boolean)
  );

  const feed = {
    version: 1,
    generatedAt: new Date().toISOString(),
    history: {
      neet: 'AIPMT (CBSE) from late 1980s; NEET-UG first held 2013 (CBSE 2013-2018, except 2014-15 AIPMT); NTA conducts NEET since 2019',
      coverageNote: 'This feed links official NTA material only: archive QP sets (2020, all language sets) + latest NTA notices/keys currently published (2025-26 at the time of writing). Other years QP PDFs are not in the public NTA archive. Pre-2019 CBSE/AIPMT papers have no official online archive.',
    },
    notifications: notifications.sort((a, b) => (b.year || 0) - (a.year || 0)),
    papers: papers.sort((a, b) => (b.year || 0) - (a.year || 0)),
    sources,
  };

  for (const out of [OUT_ANDROID, OUT_PHP]) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(feed, null, 2) + '\n', 'utf8');
    console.log(`[neet-sync] wrote ${path.relative(ROOT, out)}`);
  }
  console.log(`[neet-sync] notifications=${feed.notifications.length} papers=${feed.papers.length} archivePages=${pagesOk}`);
  for (const s of sources) console.log(`[neet-sync] ${s.status.toUpperCase()} ${s.name} ${s.error ? '(' + s.error + ')' : ''}`);
}

main().catch((err) => {
  console.error('[neet-sync] ERROR:', err);
  process.exit(1);
});
