#!/usr/bin/env node
// P0-1 executable test: allowlist sanitizer in packages/shared/utils/mathSanitizer.ts.
// Transpiles the single self-contained TS module with the typescript package
// (already a devDependency) and runs it in a vm context — no DOM required.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const srcPath = path.join(process.cwd(), 'packages', 'shared', 'utils', 'mathSanitizer.ts');
const source = fs.readFileSync(srcPath, 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const mod = { exports: {} };
vm.runInNewContext(outputText, { module: mod, exports: mod.exports, console }, { filename: 'mathSanitizer.ts' });
const { sanitizeMathHtml, sanitizeHtmlAllowlist } = mod.exports;
if (typeof sanitizeMathHtml !== 'function' || typeof sanitizeHtmlAllowlist !== 'function') {
  console.error('[test-math-sanitizer] FAIL: sanitizeMathHtml/sanitizeHtmlAllowlist not exported');
  process.exit(1);
}

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL ${name}: ${err && err.message ? err.message : err}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
function assertNoActive(name, out, needles) {
  check(name, () => {
    for (const nd of needles) assert(!out.toLowerCase().includes(nd.toLowerCase()), `output still contains "${nd}": ${out}`);
  });
}

// --- Attack payloads (proof cases from the audit) ---
for (const fn of [sanitizeMathHtml, sanitizeHtmlAllowlist]) {
  const label = fn.name;
  assertNoActive(`${label}: <img onerror> stripped`, fn('<p>x</p><img src=x onerror=alert(1)>'), ['onerror', 'alert(1)']);
  assertNoActive(`${label}: <svg onload> stripped, shape kept`, fn('<svg onload=alert(1)><circle cx="5" cy="5" r="4" /></svg>'), ['onload', 'alert(1)']);
  assertNoActive(`${label}: javascript: href stripped`, fn('<a href="javascript:alert(1)">click</a>'), ['javascript:', 'alert(1)']);
  assertNoActive(`${label}: entity-encoded javascript: href stripped`, fn('<a href="&#106;avascript:alert(1)">click</a>'), ['javascript:', 'alert(1)']);
  assertNoActive(`${label}: tab-split javascript: href stripped`, fn('<a href="java\tscript:alert(1)">click</a>'), ['alert(1)']);
  check(`${label}: <script> dropped with contents, text kept`, () => {
    const out = fn('<script>alert(1)</script>hello');
    assert(!out.toLowerCase().includes('script'), `script tag leaked: ${out}`);
    assert(!out.includes('alert(1)'), `script body leaked: ${out}`);
    assert(out.includes('hello'), `following text lost: ${out}`);
  });
  assertNoActive(`${label}: <svg><foreignObject> dropped`, fn('<svg><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject><rect x="1" y="1" width="9" height="9" /></svg>'), ['foreignobject']);
  assertNoActive(`${label}: onclick stripped`, fn('<div onclick="steal()">t</div>'), ['onclick', 'steal()']);
  assertNoActive(`${label}: data:text/html img src stripped`, fn('<img src="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==" alt="x">'), ['data:text/html']);
  assertNoActive(`${label}: style url(javascript:) dropped`, fn('<p style="width:10px;background:url(javascript:alert(1))">t</p>'), ['url(', 'javascript:']);
  assertNoActive(`${label}: svg <animate> href smuggle dropped`, fn('<svg><a xlink:href="javascript:alert(1)"><text x="1" y="9">L</text></a><animate attributeName="href" values="javascript:alert(1)" /></svg>'), ['javascript:', 'alert(1)', '<animate']);
}

// --- Benign samples that must survive intact ---
check('sanitizeMathHtml: math spans, sup/sub survive', () => {
  const out = sanitizeMathHtml('<p>Energy <span class="math-vec">v</span> = $\\frac{a}{b}mv^2$, H<sub>2</sub>O, x<sup>2</sup> and $\\alpha + \\beta$</p>');
  assert(out.includes('<span class="math-vec">v</span>'), `math-vec span lost: ${out}`);
  assert(out.includes('math-frac'), `math-frac lost: ${out}`);
  assert(out.includes('<sub>2</sub>') && out.includes('<sup>2</sup>'), `sub/sup lost: ${out}`);
  assert(out.includes('α + β'), `greek conversion lost: ${out}`);
});
check('sanitizeHtmlAllowlist: svg diagram (defs/marker/line/text) intact', () => {
  const svg = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#000" /></marker></defs><line x1="0" y1="0" x2="10" y2="10" stroke="#111" marker-end="url(#a)" /><text x="5" y="9" font-size="11">Label</text></svg>';
  const out = sanitizeHtmlAllowlist(svg);
  assert(out.includes('viewBox="0 0 100 100"'), `viewBox altered: ${out}`);
  assert(out.includes('markerWidth="6"'), `markerWidth altered: ${out}`);
  assert(out.includes('marker-end="url(#a)"'), `marker-end fragment url lost: ${out}`);
  assert(out.includes('<path d="M0,0 L6,3 L0,6 z" fill="#000"/>'), `path altered: ${out}`);
  assert(out.includes('>Label</text>'), `text lost: ${out}`);
});
check('sanitizeMathHtml: svg diagram intact after math pass', () => {
  const out = sanitizeMathHtml('<div><svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff" /><text x="1" y="9">A<170 peak</text></svg></div>');
  assert(out.includes('viewBox="0 0 10 10"'), `viewBox lost: ${out}`);
  assert(out.includes('<circle'), `circle lost: ${out}`);
});
check('safe https link preserved, _blank gains rel=noopener', () => {
  const out = sanitizeHtmlAllowlist('<a href="https://example.com/page" target="_blank">ok</a>');
  assert(out.includes('href="https://example.com/page"'), `href lost: ${out}`);
  assert(out.includes('rel="noopener noreferrer"'), `rel hardening missing: ${out}`);
});
check('benign data:image img preserved', () => {
  const out = sanitizeHtmlAllowlist('<img src="data:image/png;base64,AAAA" alt="x" class="ncert-custom-img" style="display:none">');
  assert(out.includes('src="data:image/png;base64,AAAA"'), `data:image lost: ${out}`);
  assert(out.includes('style="display:none"'), `benign style lost: ${out}`);
});
check('notes structure (section/table/details/data-attrs) preserved', () => {
  const html = '<section class="ncert-subtopic" data-section="theory" data-topic-code="PHY-U1"><details><summary>Q?</summary><div data-pdf-block="1"><table><thead><tr><th colspan="2">H</th></tr></thead><tbody><tr><td>A<170 B</td></tr></tbody></table></div></details></section>';
  const out = sanitizeHtmlAllowlist(html);
  for (const needle of ['<section class="ncert-subtopic"', 'data-topic-code="PHY-U1"', '<details>', '<summary>Q?</summary>', 'colspan="2"']) {
    assert(out.includes(needle), `lost "${needle}": ${out}`);
  }
});

console.log(`[test-math-sanitizer] ${failed === 0 ? 'PASS' : 'FAIL'} (${passed} passed, ${failed} failed)`);
process.exit(failed === 0 ? 0 : 1);
