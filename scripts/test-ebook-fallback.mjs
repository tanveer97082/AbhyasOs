#!/usr/bin/env node
/**
 * test-ebook-fallback.mjs — Verifies official_ebooks.json integrity and
 * placeholder/fallback safety (never ships fabricated URLs; missing/needs-source
 * subjects have valid empty chapters).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const EBOOKS_PATH = path.join(ROOT, 'apps', 'web', 'public', 'notes_data', 'official_ebooks.json');

assert.ok(fs.existsSync(EBOOKS_PATH), `Missing ${EBOOKS_PATH}`);
const catalog = JSON.parse(fs.readFileSync(EBOOKS_PATH, 'utf8'));
assert.ok(catalog && typeof catalog.subjects === 'object', 'official_ebooks.json must have a subjects object');

const subjects = Object.entries(catalog.subjects);
assert.ok(subjects.length >= 70, `Expected >= 70 subjects, got ${subjects.length}`);

let verifiedChapters = 0;
let pendingSubjects = 0;
const badUrls = [];

for (const [id, entry] of subjects) {
  assert.ok(entry && typeof entry === 'object', `Invalid entry for ${id}`);
  assert.ok(Array.isArray(entry.chapters), `${id}.chapters must be an array`);
  if (entry.mappingStatus === 'needs-source') {
    pendingSubjects += 1;
    assert.equal(entry.chapters.length, 0, `${id} marked needs-source must keep chapters empty`);
    continue;
  }
  for (const ch of entry.chapters) {
    verifiedChapters += 1;
    assert.equal(typeof ch.ch, 'number', `${id} chapter missing numeric ch`);
    for (const urlField of ['urlHi', 'urlEn']) {
      const val = ch[urlField];
      if (!val) continue;
      if (!/^https:\/\/\S+$/i.test(val) || /example\.com|placeholder/i.test(val)) {
        badUrls.push(`${id} ch${ch.ch}.${urlField}: ${val}`);
      }
    }
  }
}

assert.equal(badUrls.length, 0, `Invalid/placeholder PDF URLs detected:\n${badUrls.join('\n')}`);

const missingReport = ['hindibseb11', 'englishbseb11'].filter((id) => !catalog.subjects[id]);
console.log(
  `[test-ebook-fallback] PASS | subjects=${subjects.length} | verifiedChapters=${verifiedChapters} | pendingMarked=${pendingSubjects} | missingTracked=${missingReport.join(',') || 'none'}`,
);
