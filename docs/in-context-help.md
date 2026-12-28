# In-Context Help Design — AbhyasOS Admin (Phase 11.5)

**Owner:** AbhyasOS Platform Team  
**Status:** Draft (sub-phase 11.5 — Extension boundaries and help)  
**Applies to:** PHP admin web UI (`apps/php/views/`, `apps/php/public/`) and Android admin (`apps/android/` — design/document only, no SDK build).

---

## 1. Goals

- Surface help exactly where an admin needs it (per-field, per-widget, per-theme token).
- Keep help discoverable without leaving the current screen.
- Provide a searchable help index for deeper reference.
- Keep Android parity: same help keys and content, touch-friendly sheets.

---

## 2. Help key convention

Every help-able field gets a stable **help key** used to look up its tooltip/help text:

```
<domain>.<screen>.<field>
```

Examples:

- `builder.widget.heading.level` — heading level prop (1..6).
- `builder.widget.richtext.body` — rich text body (sanitized HTML).
- `theme.token.primary` — primary color token.
- `theme.css.maxBytes` — custom CSS size limit (10 KB).
- `content.status.transition` — draft → in-review → approved → published.

Help keys are versioned alongside the interface spec (`docs/widget-interface-spec.md`). When a field changes, its help key changes too (or gains a `v2` suffix), so stale help is never shown for a new schema.

Help content lives in a shared catalog (JSON) consumed by both web and Android:

```json
{
  "key": "builder.widget.heading.level",
  "title": "Heading level",
  "body": "Choose 1–6. Use one <h1> per page; do not skip levels — har accessibility ke liye yeh zaroori hai.",
  "seeAlso": ["builder.widget.heading.text"],
  "version": "1.0.0"
}
```

Hinglish is allowed in help body text where it aids understanding; English terms are kept for UI labels.

---

## 3. How help surfaces (web admin)

### 3.1 Per-field tooltip (default)

A small `?` / info icon next to each field label. Hover/focus shows a short tooltip (1–2 lines) pulled from the help catalog by help key. Keyboard: field focus + `Shift+?` opens the tooltip.

### 3.2 Help modal (expanded)

Clicking the info icon (or `Shift+?`) opens a non-blocking help modal. The modal shows title, body, `seeAlso` links, and the schema version the help applies to. An "Open help index" link takes the admin to the searchable index.

### 3.3 Widget-level help (builder canvas)

Selecting a widget in the builder shows a settings sheet with per-prop help keys (e.g. `builder.widget.button.variant`). Unsupported widgets show a fallback message + help key explaining the safe fallback.

### 3.4 Theme editor help

Each design token row shows its help key (e.g. `theme.token.surface`). The custom CSS field shows `theme.css.maxBytes` + restrictions hint.

### 3.5 Placement rules

- Help icons appear only for fields that have a catalog entry (no orphan `?` icons).
- Help never covers required-field error messages; errors take priority.
- Help is dismissible and remembered per session (localStorage / Android SharedPreferences).

---

## 4. Searchable help index

- Route: `/admin/help` (web) and a Help action in the Android admin nav.
- Full-text search over all help keys, titles, and bodies (EN/HI/UR where available).
- Results grouped by domain: `builder`, `theme`, `content`, `theme/css`, `privacy`, `security`.
- Each result links to the relevant screen and shows the help key + version.
- "What's new" section links to the latest release notes (`docs/release-notes-template.md`).

---

## 5. Android parity (design only)

- Same help keys and catalog (shared JSON) as web.
- Help surfaces as a tooltip on field long-press and a bottom sheet on tap.
- Searchable help index reachable from the admin navigation drawer.
- Touch targets ≥ 44px (Phase 1.4). No SDK build in this phase.

---

## 6. Review & maintenance

- Help keys are reviewed with every interface change (widget/validator/module/theme).
- Stale help (key not matching current schema) is flagged in release notes.
- Help content is part of the release-slice rule (Phase 0.6): backend + Android + docs + help updated together.

---

## 7. Reference

- `docs/widget-interface-spec.md` — widget/validator/module interfaces (help keys tied to schema versions).
- `docs/release-notes-template.md` — "What's new" link target.
- `docs/operator-runbook.md` — operational help for admins.
