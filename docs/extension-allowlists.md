# Reviewed Extension Allowlists — AbhyasOS (Phase 11.5)

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (sub-phase 11.5)  
**Review cadence:** Each release; platform team reviews additions/changes.  
**Applies to:** Widgets, validators, themes/presets, modules reachable from the admin builder and theme editor.

Review status values: `Reviewed` / `Approved` / `Pending` / `Deprecated`.

---

## 1. Widgets (Phase 5.1 + 5.2)

| Widget | Type | Status | Reviewed by | Date | Notes |
|---|---|---|---|---|---|
| heading | layout | Approved | Platform team | Phase 5.1 | level 1..6; align left/center/right |
| richtext | content | Approved | Platform team | Phase 5.1 | HTML-bearing; sanitized; max 20000 bytes |
| image | media | Approved | Platform team | Phase 5.1 | url (http(s)/root-relative), alt, width |
| button | action | Approved | Platform team | Phase 5.1 | variant primary/outline/ghost; url |
| card | layout | Approved | Platform team | Phase 5.1 | title, body |
| iconlist | layout | Approved | Platform team | Phase 5.1 | items (comma-separated) |
| notice | content | Approved | Platform team | Phase 5.1 | kind info/warn/danger |
| subjectgrid | data | Approved | Platform team | Phase 5.1 | subject, class |
| faq | content | Approved | Platform team | Phase 5.1 | question, answer |
| cta | action | Approved | Platform team | Phase 5.1 | title, body, btnText, btnUrl |

Full prop schemas: `BuilderSchema::WIDGET_PROPS` → `GET /api/v1/builder/schema`.

No third-party widget types are allowed without an allowlist review and a `BuilderSchema` code change.

---

## 2. Validators

| Validator | Scope | Status | Reviewed by | Date | Notes |
|---|---|---|---|---|---|
| BuilderSchema::validate | builder layout | Approved | Platform team | Phase 5.3 | strict schema validation |
| BuilderSchema::sanitize | builder layout (save) | Approved | Platform team | Phase 5.3 | defensive cleanup |
| BuilderSchema::migrate | layout version upgrade | Approved | Platform team | Phase 5.3 | 0.9.0 → 1.0.0 |
| BuilderSchema::safeUrl | URL props | Approved | Platform team | Phase 5.3 | http(s)/root-relative only |
| BuilderSchema::sanitizeHtml | HTML props | Approved | Platform team | Phase 5.3 | allowlisted elements/attrs |
| UrlValidator::http | ebook/media URLs | Approved | Platform team | Phase 2/5 | http(s) only |
| HtmlSanitizer::sanitize | chapter HTML | Approved | Platform team | Phase 2 | safe HTML for notes |

Validators are server-side; clients may pre-validate via `GET /api/v1/builder/schema` but the server remains authoritative.

---

## 3. Themes / presets (Phase 6)

| Theme / preset | Scope | Status | Reviewed by | Date | Notes |
|---|---|---|---|---|---|
| light (default) | design tokens | Approved | Platform team | Phase 6.1 | bundled default |
| dark | design tokens | Approved | Platform team | Phase 6.1 | bundled default |
| brand | design tokens | Approved | Platform team | Phase 6.4 | approved brand preset |
| custom CSS | theme customization | Approved (restricted) | Platform team | Phase 6.6 | max 10 KB; sanitized; no @import/javascript:/expression()/-moz-binding; !important stripped |

Theme tokens: published vs draft vs bundled defaults (Phase 6.7). Custom CSS is previewable, revisioned, and size-limited; source/theme file editing is not exposed from the admin UI.

---

## 4. Modules

| Module | Owner | Entry point | Status | Reviewed by | Date | Notes |
|---|---|---|---|---|---|---|
| Widget module | Phase 5 | `BuilderSchema` + `/api/v1/builder` | Approved | Platform team | Phase 5.3 | allowlisted widget types only |
| Theme tokens module | Phase 6 | `ThemeTokens` + `/api/v1/theme/tokens` | Approved | Platform team | Phase 6.1 | named tokens; draft/publish flow |
| Theme presets module | Phase 6 | `ThemePresets` + `/api/v1/theme/presets` | Approved | Platform team | Phase 6.4 | import/export validated + migrated |
| Custom CSS module | Phase 6.6 | `ThemeCss` + `/api/v1/theme/css` | Approved (restricted) | Platform team | Phase 6.6 | size-limited, sanitized, revisioned |

No runtime plugin loader executes unreviewed code. New modules require: allowlist review, code change, migration path (if versioned), release notes entry, and operator runbook update.

---

## 5. How to add / change an allowlist entry

1. Propose the extension (widget type, validator, theme, or module) with spec + review criteria.
2. Platform team reviews: safety (no arbitrary code), size limits, sanitization, migration path.
3. If approved: implement in `BuilderSchema` / `ThemeTokens` / `ThemePresets` / `ThemeCss`, update `docs/extension-allowlists.md` status to `Approved`, add release notes entry, update `docs/operator-runbook.md` if operational impact.
4. Release in the same slice as backend + Android + docs (Phase 0.6).

---

## 6. Deprecation

Deprecated entries move to status `Deprecated` with a sunset date in release notes. Follow `docs/api-deprecation-policy.md` (90-day minor / 180-day breaking minimum window).
