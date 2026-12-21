import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import esbuild from 'esbuild';

const root = process.cwd();
const out = esbuild.buildSync({
  entryPoints: [path.join(root, 'packages/shared/utils/contentPrefetchShared.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const code = out.outputFiles[0].text;
const modUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
const { buildContentPrefetchPlan, formatBytesCompact } = await import(modUrl);

const subjectsIndex = JSON.parse(fs.readFileSync(path.join(root, 'apps/web/public/notes_data/subjects_index.json'), 'utf8'));
const modelPapersIndex = JSON.parse(fs.readFileSync(path.join(root, 'apps/web/public/notes_data/model_papers/index.json'), 'utf8'));
const otaManifest = JSON.parse(fs.readFileSync(path.join(root, 'bundles/index.json'), 'utf8'));

const pcmbPlan = buildContentPrefetchPlan({
  subjectsIndex,
  enabledSubjectIds: ['physics', 'chemistry', 'biology', 'mathematics', 'hindi', 'english'],
  otaManifest,
  modelPapersIndex,
});

assert.ok(pcmbPlan.files.includes('topic_taxonomy.json'), 'includes topic_taxonomy.json');
assert.ok(pcmbPlan.files.includes('model_papers/index.json'), 'includes model_papers/index.json');
assert.ok(pcmbPlan.files.includes('practice_bank/biology.json'), 'includes practice_bank/biology.json');
assert.ok(pcmbPlan.files.includes('biology/ch01.json'), 'includes biology/ch01.json');
assert.ok(!pcmbPlan.files.some((f) => f.startsWith('history/')), 'excludes disabled subjects');
assert.equal(new Set(pcmbPlan.files).size, pcmbPlan.files.length, 'de-duplicated file list');
assert.ok(pcmbPlan.estimatedBytes > 0, 'computes positive byte estimate from bundle catalog');

const allPlan = buildContentPrefetchPlan({
  subjectsIndex,
  enabledSubjectIds: null,
  otaManifest,
  modelPapersIndex,
});
assert.ok(allPlan.totalFiles > pcmbPlan.totalFiles, 'full catalog exceeds single-stream plan');

console.log(
  `[test-content-prefetch] PASS | PCMB+Langs: ${pcmbPlan.totalFiles} files (${formatBytesCompact(pcmbPlan.estimatedBytes)}) | Full: ${allPlan.totalFiles} files (${formatBytesCompact(allPlan.estimatedBytes)})`,
);
