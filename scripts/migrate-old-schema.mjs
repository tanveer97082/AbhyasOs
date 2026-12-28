#!/usr/bin/env node
/**
 * Phase 11.2 — Old-schema → new-schema chapter migration (content contracts).
 *
 * Defines the canonical new chapter schema and a pure migration function that
 * maps an "old schema" chapter JSON (flat, renamed fields, missing bilingual
 * and structured-content fields) to the new schema used by
 * apps/php/data/notes_data/ (bilingual titles, unit/label, keyPointGroups,
 * definitions, language, publishStatus, ...).
 *
 * Old schema indicators (fixture:
 * apps/php/data/notes_data/_fixtures/old-schema-chapter.json):
 *   - id        : number (kept as-is)
 *   - title     : string  -> renamed to titleEnglish
 *   - body      : string  -> renamed to overview
 *   - status    : string  -> renamed to publishStatus
 *   - version   : number  (dropped; not part of the new chapter schema)
 *   - MISSING: unitId, unitLabel, titleHindi, bsebMarksRange,
 *              keyPointGroups, definitions, language
 *
 * Core chapter schema fields (present in every current chapter JSON under
 * apps/php/data/notes_data/<subject>/ch<NN>.json):
 *   id (number), unitId (string), unitLabel (string), titleHindi (string),
 *   titleEnglish (string), bsebMarksRange (string), overview (string),
 *   keyPointGroups (array), definitions (array).
 *
 * Recommended (not yet on every legacy file) fields:
 *   language ('en'|'hi'|'ur'), publishStatus ('draft'|'published'|'archived'|'scheduled'),
 *   updatedAt (ISO-8601 string).
 * These are reported as "recommended missing" but do not fail validation.
 */

const PUBLISH_STATUSES = ['draft', 'published', 'archived', 'scheduled'];
const LANGUAGES = ['en', 'hi', 'ur'];

/**
 * Canonical chapter schema descriptor (machine-readable).
 */
export const NEW_CHAPTER_SCHEMA = {
  version: '1.0.0',
  domain: 'content.chapter',
  store: 'apps/php/data/notes_data/<subject>/ch<NN>.json',
  required: [
    'id', 'unitId', 'unitLabel', 'titleHindi', 'titleEnglish',
    'bsebMarksRange', 'overview', 'keyPointGroups', 'definitions',
  ],
  recommended: ['language', 'publishStatus', 'updatedAt'],
  types: {
    id: 'number',
    unitId: 'string',
    unitLabel: 'string',
    titleHindi: 'string',
    titleEnglish: 'string',
    bsebMarksRange: 'string',
    overview: 'string',
    keyPointGroups: 'array',
    definitions: 'array',
    language: 'string',
    publishStatus: 'string',
    updatedAt: 'string',
  },
  enumValues: {
    language: LANGUAGES,
    publishStatus: PUBLISH_STATUSES,
  },
};

/**
 * Field renames: old field name -> new field name.
 */
const OLD_TO_NEW_FIELD = {
  title: 'titleEnglish',
  body: 'overview',
  status: 'publishStatus',
};

/**
 * Defaults for new-schema fields absent from the old record.
 */
const DEFAULTS = {
  unitId: 'unit-legacy',
  unitLabel: '',
  titleHindi: '',
  bsebMarksRange: '',
  keyPointGroups: [],
  definitions: [],
  language: 'hi',
  publishStatus: 'draft',
  updatedAt: () => new Date().toISOString(),
};

/**
 * Validate a chapter object against the schema.
 *
 * `valid` is based only on `required` fields. Returns:
 *  { valid, missing, typeErrors, extra, recommendedMissing }
 * where `extra` lists top-level fields not part of the schema and
 * `recommendedMissing` lists recommended fields absent from the chapter.
 */
export function validateChapter(chapter, schema = NEW_CHAPTER_SCHEMA) {
  const missing = [];
  const typeErrors = [];
  for (const field of schema.required) {
    if (!(field in chapter)) {
      missing.push(field);
      continue;
    }
    const expected = schema.types[field];
    const value = chapter[field];
    let ok = true;
    if (expected === 'number') {
      ok = typeof value === 'number' && Number.isFinite(value);
    } else if (expected === 'string') {
      ok = typeof value === 'string';
    } else if (expected === 'array') {
      ok = Array.isArray(value);
    }
    if (!ok) {
      typeErrors.push(`${field}: expected ${expected}, got ${typeof value}`);
      continue;
    }
    const enumVals = schema.enumValues && schema.enumValues[field];
    if (enumVals && !enumVals.includes(value)) {
      typeErrors.push(`${field}: value ${JSON.stringify(value)} not in ${JSON.stringify(enumVals)}`);
    }
  }
  // Recommended fields: reported but do not fail `valid`.
  const recommendedMissing = (schema.recommended ?? []).filter(
    (f) => !(f in chapter),
  );
  // Extra top-level fields not part of the schema.
  const known = new Set([...schema.required, ...(schema.recommended ?? [])]);
  const extra = Object.keys(chapter).filter((k) => !known.has(k));
  return {
    valid: missing.length === 0 && typeErrors.length === 0,
    missing,
    typeErrors,
    extra,
    recommendedMissing,
  };
}

/**
 * Map an old-schema chapter to the new schema. Pure: does not mutate input.
 *
 * Renamed fields are carried over, missing required fields are filled with
 * safe defaults, and invalid enum values are normalized to defaults.
 */
export function migrateChapter(oldChapter) {
  const old = oldChapter ?? {};
  const migrated = {};

  // Carry renamed fields across to the new names.
  for (const [oldField, newField] of Object.entries(OLD_TO_NEW_FIELD)) {
    if (oldField in old) {
      migrated[newField] = old[oldField];
    }
  }

  // id is kept as-is.
  if ('id' in old) {
    migrated.id = old.id;
  }

  // Fill defaults for every new-schema field still missing.
  for (const [field, def] of Object.entries(DEFAULTS)) {
    if (!(field in migrated)) {
      migrated[field] = typeof def === 'function' ? def() : def;
    }
  }

  // Normalize enum fields when the old value is not a valid new value.
  if (!PUBLISH_STATUSES.includes(migrated.publishStatus)) {
    migrated.publishStatus = 'draft';
  }
  if (!LANGUAGES.includes(migrated.language)) {
    migrated.language = 'hi';
  }

  // Provenance so audits can tell this row was migrated from an old schema.
  migrated.migratedFrom = {
    source: 'old-schema',
    renamedFields: Object.keys(OLD_TO_NEW_FIELD).filter((f) => f in old),
    migratedAt: new Date().toISOString(),
  };

  return migrated;
}

/**
 * Self-check when run directly: migrate the bundled fixture and assert it
 * conforms to the new schema.
 */
async function selfCheck() {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const fixturePath = path.join(
    process.cwd(),
    'apps',
    'php',
    'data',
    'notes_data',
    '_fixtures',
    'old-schema-chapter.json',
  );
  let failed = 0;
  const log = (name, cond, detail = '') => {
    if (cond) {
      console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
    } else {
      failed++;
      console.error(`  [FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
    }
  };

  const old = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  log('fixture loads as JSON', typeof old === 'object' && old !== null);

  // Pre-migration: the old fixture should be INVALID against the new schema.
  const before = validateChapter(old);
  log(
    'pre-migration fixture reports missing fields',
    before.missing.length > 0,
    `missing=${JSON.stringify(before.missing)}`,
  );

  const migrated = migrateChapter(old);
  const after = validateChapter(migrated);
  log('post-migration output is schema-valid', after.valid, `missing=${JSON.stringify(after.missing)} typeErrors=${JSON.stringify(after.typeErrors)}`);
  log('old renamed fields removed from top level', !('title' in migrated) && !('body' in migrated) && !('status' in migrated));
  log('publishStatus normalized to valid enum', PUBLISH_STATUSES.includes(migrated.publishStatus));
  log('language normalized to valid enum', LANGUAGES.includes(migrated.language));
  log('id preserved', migrated.id === old.id);
  log('title -> titleEnglish mapped', migrated.titleEnglish === old.title);
  log('body -> overview mapped', migrated.overview === old.body);
  log('status -> publishStatus mapped', migrated.publishStatus === old.status);
  log('migratedFrom provenance recorded', typeof migrated.migratedFrom === 'object');

  console.log(`\n[migrate-old-schema] ${failed === 0 ? 'ALL SELF-CHECKS PASSED' : failed + ' SELF-CHECK(S) FAILED'}`);
  process.exit(failed > 0 ? 1 : 0);
}

const mainFile = new URL(process.argv[1], 'file://').href;
if (import.meta.url === mainFile) {
  await selfCheck();
}
