# Release Notes Template — AbhyasOS

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (sub-phase 11.5)  
**Use:** Copy this file for each release, fill in all sections, and publish with the release tag.

---

# v<MAJOR>.<MINOR>.<PATCH> — <Release name>

**Released:** YYYY-MM-DD  
**Interface spec version:** widget/validator/module `1.0.0` (see `docs/widget-interface-spec.md`)  
**PHP version:** 8.2+  
**Android:** design/document only in this phase (no SDK build)

---

## 1. What changed

### Features
- ...
- ...

### Fixes
- ...
- ...

### Docs
- `docs/widget-interface-spec.md` — ...
- `docs/extension-allowlists.md` — ...
- `docs/in-context-help.md` — ...
- `docs/operator-runbook.md` — ...

### Interface changes (breaking / non-breaking)
- Widget schema: `1.0.0` → `1.0.0` (no change) / bump with migration notes
- Theme tokens: ...
- Deprecations: see section 4

---

## 2. Migration steps

If this release changes a versioned interface, admins/operators must:

1. **Back up** before upgrading (see `docs/operator-runbook.md` → Backup/restore).
2. **Migrate layouts:** older `0.9.0` builder layouts migrate automatically to `1.0.0` with a `migrated: true` flag and `migrationNotes[]` trail (see `BuilderSchema::migrate()`).
3. **Re-validate:** re-save layouts through `POST /api/v1/builder` so they validate against the current schema.
4. **Theme:** re-publish theme tokens/presets if token names changed (Phase 6).
5. **Android:** rebuild against the new interface spec if widget/token names changed (design only this phase).

If no interface change: "No migration required."

---

## 3. Deprecations

| Item | Deprecated in | Sunset date | Replacement | Header |
|---|---|---|---|---|
| ... | vX.Y.Z | YYYY-MM-DD | ... | `Deprecation: true` |

Follow `docs/api-deprecation-policy.md`:

- Minimum 90 days between `Deprecation: true` and `Sunset` for minor changes.
- Minimum 180 days for breaking removals affecting learner-facing flows.
- Sunset responses include `Sunset: <RFC 8594 date>` and `Link: rel="deprecation"`.

If none: "No deprecations in this release."

---

## 4. Rollback

### Fast rollback (same release)
1. Revert the PHP deploy to the previous release tag.
2. Revert theme tokens/presets to the previous published revision (`/api/v1/theme/tokens/restore-revision`).
3. Revert builder layouts to the previous saved revision (`/api/v1/builder/revisions` + `builder/restore`).
4. Clear cache (see `docs/operator-runbook.md` → Cache clear).

### Data rollback (backup restore)
1. Restore the latest encrypted backup (see `docs/operator-runbook.md` → Backup/restore).
2. Verify integrity before routing traffic back.
3. Record the restore in the audit log and incident timeline.

### Rollback decision
- Roll back if: builder layouts fail validation after upgrade, theme publish breaks rendering, or `422` errors spike on `/api/v1/builder`.
- Do **not** roll back solely for cosmetic issues; log and fix in the next patch.

---

## 5. Known issues

- ...
- ...

---

## 6. Help & support

- In-context help: `/admin/help` (searchable index) — see `docs/in-context-help.md`.
- Operator runbook: `docs/operator-runbook.md`.
- File an issue under `AbhyasOS/Platform` with the release version, affected path, and reproduction steps.
