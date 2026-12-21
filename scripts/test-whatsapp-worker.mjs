import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { buildSync } from 'esbuild';

const ROOT = process.cwd();

function loadTsModule(relPath) {
  const res = buildSync({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', code);
  fn(mod.exports, () => ({}), mod);
  return mod.exports;
}

const workerMod = loadTsModule('services/content-api/src/index.ts').default;

// 1. Health endpoint reports whatsappConfigured=false when secrets unset
{
  const resp = await workerMod.fetch(
    new Request('https://abhyasos.dpdns.org/api/content/health'),
    { CONTENT: {}, FIREBASE_PROJECT_ID: 'demo' },
    { waitUntil() {} },
  );
  assert.equal(resp.status, 200);
  const body = await resp.json();
  assert.equal(body.ok, true);
  assert.equal(body.whatsappConfigured, false);
}

// 2. Health endpoint reports whatsappConfigured=true when secrets set, without leaking values
{
  const secretVal = 'TEST_SECRET_DO_NOT_LEAK';
  const resp = await workerMod.fetch(
    new Request('https://abhyasos.dpdns.org/api/content/health'),
    {
      CONTENT: {},
      FIREBASE_PROJECT_ID: 'demo',
      META_WHATSAPP_TOKEN: secretVal,
      META_WHATSAPP_PHONE_ID: '1234567890',
    },
    { waitUntil() {} },
  );
  assert.equal(resp.status, 200);
  const rawText = await resp.text();
  assert.ok(!rawText.includes(secretVal), 'Health response must never leak token');
  const body = JSON.parse(rawText);
  assert.equal(body.whatsappConfigured, true);
}

// 3. POST /api/content/otp/whatsapp returns 503 whatsapp_not_configured when token unset
{
  const resp = await workerMod.fetch(
    new Request('https://abhyasos.dpdns.org/api/content/otp/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9876543210', code: '123456' }),
    }),
    { CONTENT: {}, FIREBASE_PROJECT_ID: 'demo' },
    { waitUntil() {} },
  );
  assert.equal(resp.status, 503);
  const body = await resp.json();
  assert.equal(body.ok, false);
  assert.equal(body.error, 'whatsapp_not_configured');
}

// 4. sendWhatsAppOtpViaWorker returns {ok:false, reason:'whatsapp_not_configured'} on 503 so caller falls back to wa.me
{
  const otpSrc = fs.readFileSync(path.join(ROOT, 'apps/web/src/services/otpService.ts'), 'utf8')
    .replace(/import\s+.*from\s+['"]firebase\/firestore['"];?/g, '')
    .replace(/import\s+.*from\s+['"]\.\/masterFirebase['"];?/g, '')
    .replace(/import\s+.*from\s+['"]\.\/cloudflareContentService['"];?\n/g, '')
    .replace(
      /export interface WhatsAppCloudConfig/,
      `const CDN_CONFIG_STORAGE_KEY = 'abhyasos_content_cdn_v1';\nconst DEFAULT_WORKER_API_URL = 'https://abhyasos.dpdns.org/api/content';\nexport interface WhatsAppCloudConfig`,
    );
  const stripped = buildSync({
    stdin: {
      contents: otpSrc,
      loader: 'ts',
    },
    bundle: false,
    format: 'cjs',
    write: false,
  }).outputFiles[0].text;
  const mod = { exports: {} };
  vm.runInNewContext(
    `(function(exports,module,fetch,AbortController,setTimeout,clearTimeout){${stripped}\n})`,
  )(
    mod.exports,
    mod,
    async () =>
      new Response(JSON.stringify({ ok: false, error: 'whatsapp_not_configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    AbortController,
    setTimeout,
    clearTimeout,
  );
  const res = await mod.exports.sendWhatsAppOtpViaWorker('9876543210', '654321');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'whatsapp_not_configured');
}

console.log('[test-whatsapp-worker] PASS (4/4 worker + otpService fallback checks)');
