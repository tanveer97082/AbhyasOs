import path from 'node:path';
import assert from 'node:assert/strict';
import esbuild from 'esbuild';

const root = process.cwd();
const out = esbuild.buildSync({
  entryPoints: [path.join(root, 'packages/shared/utils/featureEntitlementsShared.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const code = out.outputFiles[0].text;
const modUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
const { resolveFeatureAccess, sanitizeFeatureGrantsMap, resolveAllowedThemes, KNOWN_THEME_IDS } = await import(modUrl);

const scope = {
  classLevel: 'class_12',
  board: 'bseb',
  goalCategory: 'board',
  isUnder10: false,
};

const controls = {
  version: 1,
  updatedAtIso: '',
  restrictionMessageEn: '',
  restrictionMessageHi: '',
  scopes: {
    class_12: {
      exam_packs: false,
      notes_reader: true,
    },
  },
};

// 1. Admin bypass (even if explicit false grant exists)
assert.equal(
  resolveFeatureAccess('exam_packs', {
    grants: { exam_packs: { featureId: 'exam_packs', enabled: false } },
    profileScope: scope,
    controls,
    role: 'admin',
    viewAsRole: null,
  }),
  true,
  'admin bypasses restriction when not previewing',
);

// 2. Admin previewing as student obeys grant + scope
assert.equal(
  resolveFeatureAccess('exam_packs', {
    grants: { exam_packs: { featureId: 'exam_packs', enabled: false } },
    profileScope: scope,
    controls,
    role: 'admin',
    viewAsRole: 'student',
  }),
  false,
  'admin with viewAsRole obeys grant/scope',
);

// 3. Per-user explicit ON overrides scope OFF
assert.equal(
  resolveFeatureAccess('exam_packs', {
    grants: { exam_packs: { featureId: 'exam_packs', enabled: true } },
    profileScope: scope,
    controls,
    role: 'student',
  }),
  true,
  'per-user grant true overrides scope false',
);

// 4. Per-user explicit OFF overrides scope ON
assert.equal(
  resolveFeatureAccess('notes_reader', {
    grants: { notes_reader: { featureId: 'notes_reader', enabled: false } },
    profileScope: scope,
    controls,
    role: 'student',
  }),
  false,
  'per-user grant false overrides scope true',
);

// 5. Another student without grant falls back to scope controls
assert.equal(
  resolveFeatureAccess('exam_packs', {
    grants: {},
    profileScope: scope,
    controls,
    role: 'student',
  }),
  false,
  'student without grant falls back to scope false',
);

// 6. Default true when neither grant nor scope disables it
assert.equal(
  resolveFeatureAccess('formula_sheet', {
    grants: {},
    profileScope: scope,
    controls,
    role: 'student',
  }),
  true,
  'default true when unrestricted',
);

// 7. Sanitizer drops unknown feature IDs & non-boolean enabled
const sanitized = sanitizeFeatureGrantsMap({
  exam_packs: { enabled: true, grantedBy: 'admin1', note: 'x'.repeat(200) },
  bogus_feat: { enabled: true },
  notes_reader: { enabled: 'yes' },
});
assert.ok(sanitized.exam_packs && sanitized.exam_packs.note.length === 120);
assert.equal(sanitized.bogus_feat, undefined);
assert.equal(sanitized.notes_reader, undefined);

// 8. Theme allowlist: empty/absent => all known themes
const themeDefault = resolveAllowedThemes({
  grants: {},
  profileScope: scope,
  controls,
  role: 'student',
});
assert.equal(themeDefault.pickerAllowed, true);
assert.deepEqual(themeDefault.allowedThemes, KNOWN_THEME_IDS);
assert.equal(themeDefault.defaultTheme, 'abhyas-dark');

// 9. Theme allowlist: global vs scope override (scope wins) & invalid IDs filtered
const themeControls = {
  ...controls,
  allowedThemes: ['abhyas-dark', 'bogus-theme', 'sepia'],
  scopes: {
    ...controls.scopes,
    class_12: {
      ...controls.scopes.class_12,
      allowedThemes: ['editorial', 'invalid-id'],
    },
  },
};
const themeScopeRes = resolveAllowedThemes({
  grants: {},
  profileScope: scope,
  controls: themeControls,
  role: 'student',
});
assert.equal(themeScopeRes.pickerAllowed, true);
assert.deepEqual(themeScopeRes.allowedThemes, ['editorial']);
assert.equal(themeScopeRes.defaultTheme, 'editorial');

// 10. Theme allowlist: grant theme_picker=false hides picker
const themeDenied = resolveAllowedThemes({
  grants: { theme_picker: { featureId: 'theme_picker', enabled: false } },
  profileScope: scope,
  controls: themeControls,
  role: 'student',
});
assert.equal(themeDenied.pickerAllowed, false);
assert.deepEqual(themeDenied.allowedThemes, []);

// 11. Theme allowlist: all invalid IDs clamp to ['abhyas-dark']
const themeClamp = resolveAllowedThemes({
  grants: {},
  profileScope: { classLevel: 'class_9', board: 'cbse', goalCategory: 'board', isUnder10: false },
  controls: { ...controls, allowedThemes: ['invalid-1', 'invalid-2'] },
  role: 'student',
});
assert.equal(themeClamp.pickerAllowed, true);
assert.deepEqual(themeClamp.allowedThemes, ['abhyas-dark']);

console.log('[test-feature-entitlements] PASS (11/11 resolution, sanitizer & theme allowlist checks)');
