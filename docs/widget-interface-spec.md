# Widget / Validator / Module Interface Spec — AbhyasOS (Phase 11.5)

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (sub-phase 11.5 — Extension boundaries and help)  
**Applies to:** Visual Page Builder (Phase 5), Theme Editor & Design System (Phase 6), and any future extension points in the PHP admin (`apps/php/`) and the Android admin (`apps/android/` — design/document only, no SDK build).

---

## 1. Purpose

Define the versioned, bounded contract that separates **approved extensions** (widgets, validators, modules, theme tokens) from arbitrary code execution. Every extension that reaches the renderer must pass through a reviewed allowlist and a server-side validator. No arbitrary PHP/JavaScript may be injected through these interfaces.

This document is the living counterpart of:

- `apps/php/src/Support/BuilderSchema.php` — canonical PHP implementation (Phase 5.3 safe shared layout schema).
- `apps/php/src/Controllers/V1/AdminApiController.php` — `GET /api/v1/builder/schema` exposes the descriptor clients validate against locally (server remains authoritative).
- Phase 6 theme tokens / presets / custom CSS (`ThemeTokens`, `ThemePresets`, `ThemeCss`).

---

## 2. Versioning contract

| Constant | Value | Meaning |
|---|---|---|
| `BuilderSchema::CURRENT_VERSION` | `1.0.0` | Layout schema version that validates directly. |
| `BuilderSchema::SUPPORTED_VERSIONS` | `['1.0.0']` | Versions accepted as-is. |
| `BuilderSchema::MIGRABLE_VERSIONS` | `['0.9.0']` | Older versions `migrate()` can upgrade forward. |

Rules:

- Schema versions are semver-ish strings (`major.minor.patch`).
- A `major` bump is a breaking change (new minor version of this interface spec, new release notes entry, migration path required).
- Unknown / unsupported / non-migratable versions are rejected with `422` — never silently coerced.
- Migratable older versions are upgraded with an explicit `migrated: true` flag and a `migrationNotes[]` trail (see `BuilderSchema::migrate()`).
- Every interface change is released in the same slice as its backend + Android + docs (Phase 0.6 same-release rule).

---

## 3. Widget interface contract

### 3.1 Layout envelope

```json
{
  "version": "1.0.0",
  "page": "home",
  "widgets": [
    { "id": "w_hero", "type": "heading", "props": { "text": "Welcome", "level": 2 } }
  ]
}
```

- `version`: string, required, must be in `SUPPORTED_VERSIONS` (or migratable).
- `page`: string, required, non-empty, max 100 chars, `^[A-Za-z0-9_\-:\.]+$`.
- `widgets`: array of widget objects (may be empty). Unknown top-level keys rejected.

### 3.2 Widget object

```json
{ "id": "string", "type": "string", "props": { ... } }
```

- `id`: non-empty, letters/digits/_/`-`/`:`, max 128 chars, unique within the layout.
- `type`: must be in the **widget allowlist** (section 4).
- `props`: object; only keys allowed for that widget type (section 4.2). Extra keys rejected at validate time and stripped at sanitize time.

### 3.3 Validator interface (server)

Implemented by `BuilderSchema`:

| Method | Role |
|---|---|
| `BuilderSchema::descriptor(): array` | Returns the JSON-shape descriptor served at `GET /api/v1/builder/schema` so clients (web + Android) can pre-validate locally. |
| `BuilderSchema::validate(array $layout): array` | Strict validation: version, page, widget ids, allowlisted types, allowed props, required props, type/enum/range/length/URL/HTML rules. Returns `{ valid, details[] }`. |
| `BuilderSchema::sanitize(array $layout): array` | Defensive save-time cleanup: strips disallowed props, sanitizes HTML props, neutralizes unsafe URLs. Does not mutate input. |
| `BuilderSchema::migrate(array $layout): array` | Upgrades migratable older versions to `CURRENT_VERSION` with `migrated` + `migrationNotes`. |
| `BuilderSchema::safeUrl(string): string` | http(s) absolute or root-relative `/...`; rejects `javascript:`, `data:`, `vbscript:`, `//`. |
| `BuilderSchema::sanitizeHtml(string): string` | Keep-only allowlisted elements/attributes; drops `<script>`/`<style>` and dangerous subtrees. |

Guarantees:

- No arbitrary PHP execution (no `eval`, no file writes from props, no template injection).
- No arbitrary JavaScript (no `<script>`, no `on*` handlers, no `javascript:`/`data:`/`vbscript:` URLs except safe inline `data:image/*` in rich text `src`).
- HTML/URL-bearing props sanitized both at validate time (reject) and save time (defensive strip).

### 3.4 Module interface (theme / design tokens)

Phase 6 owns theme tokens, presets, and custom CSS. The module boundary:

| Module | Owner | Entry point | Boundary rule |
|---|---|---|---|
| Theme tokens | Phase 6 | `GET|POST /api/v1/theme/tokens`, `ThemeTokens` | Named tokens only; published vs draft vs bundled defaults (Phase 6.7). |
| Theme presets | Phase 6 | `GET|POST|PUT /api/v1/theme/presets`, `ThemePresets` | Approved light/dark/brand presets; import/export validated + migrated. |
| Custom CSS | Phase 6.6 | `GET|POST /api/v1/theme/css`, `ThemeCss` | Restricted, size-limited (max 10 KB), sanitized, previewable, revisioned; source/theme file editing not exposed. |

Modules (widgets, validators, themes) are **registered by allowlist**, not by dropping files into a plugins dir. There is no runtime plugin loader that executes arbitrary code.

---

## 4. Reviewed widget allowlist (Phase 5.1 + 5.2)

Approved widget types (exactly these; no others reach the renderer):

| Widget | Phase | Required props | Notes |
|---|---|---|---|
| `heading` | 5.1 | text, level | level 1..6; align optional |
| `richtext` | 5.1 | body | HTML-bearing; sanitized |
| `image` | 5.1 | — | url, alt, width |
| `button` | 5.1 | text, variant | url optional; variant primary/outline/ghost |
| `card` | 5.1 | title, body | |
| `iconlist` | 5.1 | items | comma-separated |
| `notice` | 5.1 | kind, message | kind info/warn/danger |
| `subjectgrid` | 5.1 | subject, class | subject/exam grid |
| `faq` | 5.1 | question, answer | |
| `cta` | 5.1 | title, body, btnText, btnUrl | call-to-action |

Full per-type prop schemas live in `BuilderSchema::WIDGET_PROPS` and are exposed via `GET /api/v1/builder/schema`.

Review status: all 10 reviewed and approved for Phase 5.1/5.2 (see `docs/extension-allowlists.md`).

---

## 5. Extension boundaries

- **Allowed:** new widget *types* only via this spec + allowlist review + code change in `BuilderSchema::WIDGET_TYPES`/`WIDGET_PROPS` + release notes entry.
- **Allowed:** new theme tokens/presets via Phase 6 module boundary (validated, migration, revision).
- **Not allowed:** arbitrary PHP classes, arbitrary JavaScript, `<script>`, `on*` handlers, `javascript:`/`data:`/`vbscript:` URLs, source/theme file editing from the admin UI.
- **Not allowed:** a third-party "plugin directory" that is loaded and executed without review.

Every layout saved through `POST /api/v1/builder` (and legacy CMS endpoints) is validated + sanitized by `BuilderSchema` before persistence. The Android client mirrors the same allowlist and renders unsupported widgets with a safe fallback (Phase 5.6).

---

## 6. Reference

- `apps/php/src/Support/BuilderSchema.php` — canonical implementation (Phase 5.3).
- `apps/php/src/Controllers/V1/AdminApiController.php` — `builder/schema`, `builder`, `theme/*` routes.
- `docs/extension-allowlists.md` — reviewed allowlists with review status.
- `docs/in-context-help.md` — in-context help design.
- `docs/operator-runbook.md` — operator runbook.
- `docs/release-notes-template.md` — release notes template.
