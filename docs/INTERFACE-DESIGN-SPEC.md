# Interface Design Spec — Complete Layouts + Themes

Status: COMPLETE — builds on docs/INTERFACE-DESIGN-PLAN.md; sources: apps/web (web app + portal source), android (native), public (static pages).
Created: 2026-12-21

---

## 1. Layout grammar (shared primitives)

Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 dp. Corner radius: cards/sheets 16dp, modals 20dp, buttons 10dp, pills 999dp. Max content width: 720dp (phone), 960dp (tablet+). Topbar height: 56dp. Touch targets: >=48dp.

Shell primitives (used by web app, portal, native, public pages):
- Topbar: sticky, 56dp, contains: left = logo/name; right = menu button (web), theme switcher, avatar/notices bell.
- Nav drawer: slides from left, width 280dp, sections grouped (Study tools / Notices / Settings).
- Content column: max-width 720dp, padding 16dp, left-aligned.
- Card: bg `--bg-card`, border 1px `--border-subtle`, radius 16dp, shadow `--shadow-card`; padding 16dp.
- Sheet/modal: overlay rgba(0,0,0,.5), sheet bottom (phone) / centered (desktop), radius top 20dp / 20dp, padding 16dp.
- Button: primary = `--brand` bg, `--brand-ink` text; secondary = transparent with `--border`; ghost = text only; danger = `--danger` soft bg + `--danger` text.
- Input: bg `--bg-elevated`, border 1px `--border-subtle`, radius 10dp, padding 12dp.
- Badge: `--badge-bg` bg, accent text; status: ok/warn/danger soft + colored text.

Breakpoints: phone <=430dp, tablet 431-960dp, desktop >960dp (content max-width 720/960).

## 2. Complete layout spec (per surface)

### 2.1 Web app shell (apps/web, SPA in WebView + browser)

```
+--------------------------------------------------+
| topbar: logo | menu btn | theme btn | avatar | 56dp
+--------------------------------------------------+
| drawer (left slide, 280dp)                       |
| content (max-width 720dp, padding 16dp)         |
+--------------------------------------------------+
```
Nav drawer sections: "Study tools" (Dashboard, Revision/Notes, Print Studio, CBT/Quiz, Quick Revision, Diagram Lab), "Account & Study Tools" (AI Tutor, Settings, Admin), "Notices".

### 2.2 Dashboard

```
[hero: greeting + date + streak chip (right)]
[grid 2col: subject cards (56 subjects) | exam countdown card]
[row: daily goal card | analytics charts row]
[quick actions row: Print Studio | CBT | Revision | Library]
```

### 2.3 Revision / Reader (subject -> chapter -> unit -> reader)

```
[subject chips row]
[chapter list (left) | reader (right, max 720dp)]
reader: title, meta (subject/chapters/units), content, actions: prev/next chapter, "Open in Print Studio"
```

### 2.4 Print Studio (modal)

```
[mode: chapter | unit | full book]
[columns: 1/2/3] [orientation: portrait/landscape] [ink mode]
[preview area (A4)]
[buttons: Export A4 / Cancel]
```

### 2.5 CBT / Quiz

```
[quiz meta: subject, timer (countdown), question x/y]
[question card: prompt + options]
[footer: prev/next, finish]
[scorecard after finish: per-question review + printable A4]
```

### 2.6 Settings

```
[section cards: Appearance (theme list incl. eye-shield) | AI Tutor | Reading | Study | Focus | Backup | Updates]
each section expandable card (chevron)
```

### 2.7 Admin
```
[leaderboard table] [topper controls] [community panel]
```

### 2.8 Notices
```
[notice list] [notice detail drawer]
```

### 2.9 Auth & cloud modals (login, vault, leaderboard, account, profile)
```
[modal: form fields + primary action ("Log in", "Save", "Delete" two-tap)]
```

### 2.10 Floating AI Tutor + cookie consent
```
bubble (bottom-right, FAB) | banner (bottom, dismiss)
```

### 2.11 Portal shell (apps/portal, WebView offline shell)
Same as web app shell (topbar + drawer + content) with offline badge in topbar; reader uses bridge; Offline Library opens as sheet (mode bundleLibrary).

### 2.12 Portal Offline Library
```
[catalog list: bundles/classes with status badges (Bundled/Partial/Current/Update/None)]
[download progress bar + per-file progress] [Resume / Cancel buttons]
```

### 2.13 Native: activity_main + includes
```
[include_main_top_bar] [include_main_update_banner]
[content: include_notes_subjects_landing | include_notes_units_browser | include_notes_reader_stage]
```

### 2.14 Native: activity_settings + includes
```
[include_settings_ai_tutor | include_settings_appearance | include_settings_backup | include_settings_focus_shield | include_settings_study | include_settings_updates]
```

### 2.15 Native: dialogs
- dialog_print_studio: same fields as web Print Studio.
- dialog_crash_report: message + "OK".
- dialog_searchable_picker: search field + result list.

### 2.16 Native widget: exam countdown
```
[widget_exam_countdown: countdown number + label]
```

### 2.17 Public pages (about/contact/privacy/terms/store_screenshots)
```
[topbar: logo | nav: About Us | Contact | Privacy Policy | Terms]
[hero: one headline + one CTA]
[feature grid (3 cards)]
[footer]
```

## 3. Complete theme definitions

Base = abhyas-dark values (section 1 of `apps/web/src/styles/00-tokens-and-themes.css`). amoled / forest / high-contrast / navy share base values. Themes below list only the roles that DIFFER from base; all other roles inherit base.

Base roles: --bg-app #09090B, --bg-card #111318, --bg-elevated #181B22, --text-primary #F8FAFC, --text-secondary #94A3B8, --border-subtle #1E2430, --accent-primary #2563EB, --accent-secondary #10B981, --accent-spark #06B6D4, --badge-bg rgba(37,99,235,.16), --shadow-card 0 4px 20px rgba(0,0,0,.55), --brand #2563EB, --brand-dark #3B82F6, --brand-soft rgba(37,99,235,.16), --brand-ink #FFFFFF, --bg #09090B, --card #111318, --surface #111318, --surface-subtle #181B22, --surface-2 #181B22, --ink #F8FAFC, --muted #94A3B8, --border #1E2430, --topbar-bg #09090B, --topbar-ink #F8FAFC, --topbar-border #1E2430, --topbar-chip-bg #141821, --topbar-chip-border #262F40, --ok #10B981, --ok-soft rgba(16,185,129,.14), --warn #F59E0B, --warn-soft rgba(245,158,11,.15), --danger #EF4444, --danger-soft rgba(239,68,68,.16), --ok-ink #34D399, --warn-ink #FBBF24, --danger-ink #FB7185.

### 3.1 abhyas-light
--bg-app #F8FAFC, --bg-card #FFFFFF, --bg-elevated #F1F5F9, --text-primary #0F172A, --text-secondary #475569, --border-subtle #E2E8F0, --accent-primary #2563EB, --accent-secondary #059669, --accent-spark #0891B2, --badge-bg #EFF6FF, --shadow-card 0 2px 12px rgba(15,23,42,.06), --brand #2563EB, --brand-dark #1D4ED8, --brand-soft #EFF6FF, --brand-ink #FFFFFF, --bg #F8FAFC, --card #FFFFFF, --surface #FFFFFF, --surface-subtle #F1F5F9, --surface-2 #F1F5F9, --ink #0F172A, --muted #475569, --border #E2E8F0, --topbar-bg #FFFFFF, --topbar-ink #0F172A, --topbar-border #E2E8F0, --topbar-chip-bg #F1F5F9, --topbar-chip-border #CBD5E1, --ok #059669, --ok-soft #ECFDF5, --warn #B45309, --warn-soft #FEF3C7, --danger #B91C1C, --danger-soft #FEE2E2, --ok-ink #047857, --warn-ink #B45309, --danger-ink #BE123C.

### 3.2 cyber
--bg-app #050505, --bg-card #0D0D10, --bg-elevated #141419, --text-primary #FFFFFF, --text-secondary #D4D4D8, --border-subtle #27272A, --accent-primary #FACC15, --accent-secondary #22D3EE, --accent-spark #F43F5E, --badge-bg rgba(250,204,21,.14), --shadow-card 0 4px 20px rgba(0,0,0,.7), --brand #FACC15, --brand-dark #22D3EE, --brand-soft rgba(250,204,21,.14), --brand-ink #050505, --bg #050505, --card #0D0D10, --surface #0D0D10, --surface-subtle #141419, --surface-2 #141419, --ink #FFFFFF, --muted #D4D4D8, --border #27272A, --topbar-bg #050505, --topbar-ink #FFFFFF, --topbar-border #27272A, --topbar-chip-bg #111116, --topbar-chip-border #3F3F46, --ok #22D3EE, --ok-soft rgba(34,211,238,.14), --warn #FACC15, --warn-soft rgba(250,204,21,.14), --danger #F43F5E, --danger-soft rgba(244,63,94,.16), --ok-ink #34D399, --warn-ink #FBBF24, --danger-ink #FB7185.

### 3.3 eye-shield (Zero-Blue-Light)
--bg-app #080705, --bg-card #12100C, --bg-elevated #1A1712, --text-primary #F5EFE6, --text-secondary #C9BDA6, --border-subtle #262118, --accent-primary #D97706, --accent-secondary #F59E0B, --accent-spark #F59E0B, --badge-bg rgba(217,119,6,.16), --shadow-card 0 4px 20px rgba(0,0,0,.55), --brand #D97706, --brand-dark #F59E0B, --brand-soft rgba(217,119,6,.16), --brand-ink #FFF7ED, --bg #080705, --card #12100C, --surface #12100C, --surface-subtle #1A1712, --surface-2 #1A1712, --ink #F5EFE6, --muted #C9BDA6, --border #262118, --topbar-bg #080705, --topbar-ink #F5EFE6, --topbar-border #262118, --topbar-chip-bg #171410, --topbar-chip-border #3A3226, --ok #F59E0B, --ok-soft rgba(245,158,11,.14), --warn #F59E0B, --warn-soft rgba(245,158,11,.16), --danger #B91C1C, --danger-soft rgba(185,28,28,.16), --ok-ink #34D399, --warn-ink #FBBF24, --danger-ink #FB7185.

### 3.4 editorial
--bg-app #FAF8F5, --bg-card #FFFFFF, --bg-elevated #F3EFE8, --text-primary #1C1917, --text-secondary #57534E, --border-subtle #E7E5E4, --accent-primary #2563EB, --accent-secondary #059669, --accent-spark #0891B2, --badge-bg #EFF6FF, --shadow-card 0 2px 12px rgba(28,25,23,.06), --brand #2563EB, --brand-dark #1D4ED8, --brand-soft #EFF6FF, --brand-ink #FFFFFF, --bg #FAF8F5, --card #FFFFFF, --surface #FFFFFF, --surface-subtle #F3EFE8, --surface-2 #F3EFE8, --ink #1C1917, --muted #57534E, --border #E7E5E4, --topbar-bg #FAF8F5, --topbar-ink #1C1917, --topbar-border #E7E5E4, --topbar-chip-bg #F3EFE8, --topbar-chip-border #D6D3D1, --ok #059669, --ok-soft #ECFDF5, --warn #B45309, --warn-soft #FEF3C7, --danger #B91C1C, --danger-soft #FEE2E2, --ok-ink #047857, --warn-ink #B45309, --danger-ink #BE123C.

### 3.5 sepia
--bg-app #F4ECD8, --bg-card #FBF6EA, --bg-elevated #EBE0C7, --text-primary #3B2F2F, --text-secondary #6B5748, --border-subtle #DFD1B4, --accent-primary #1D4ED8, --accent-secondary #059669, --accent-spark #0E7490, --badge-bg rgba(29,78,216,.1), --shadow-card 0 2px 10px rgba(59,47,47,.07), --brand #1D4ED8, --brand-dark #1E40AF, --brand-soft rgba(29,78,216,.11), --brand-ink #FFFFFF, --bg #F4ECD8, --card #FBF6EA, --surface #FBF6EA, --surface-subtle #EBE0C7, --surface-2 #EBE0C7, --ink #3B2F2F, --muted #6B5748, --border #DFD1B4, --topbar-bg #F4ECD8, --topbar-ink #3B2F2F, --topbar-border #DFD1B4, --topbar-chip-bg #EBE0C7, --topbar-chip-border #D1BFA0, --ok #059669, --ok-soft #DCFCE7, --warn #B45309, --warn-soft #FEF3C7, --danger #B91C1C, --danger-soft #FEE2E2, --ok-ink #047857, --warn-ink #B45309, --danger-ink #BE123C.

### 3.6 midnight / navy (identical)
--bg-app #0B1120, --bg-card #131C31, --bg-elevated #1B2742, --text-primary #F8FAFC, --text-secondary #94A3B8, --border-subtle #1E293B, --accent-primary #2563EB, --accent-secondary #10B981, --accent-spark #06B6D4, --badge-bg rgba(37,99,235,.18), --shadow-card 0 4px 18px rgba(2,6,23,.45), --brand #3B82F6, --brand-dark #60A5FA, --brand-soft rgba(59,130,246,.18), --brand-ink #FFFFFF, --bg #0B1120, --card #131C31, --surface #131C31, --surface-subtle #1B2742, --surface-2 #1B2742, --ink #F8FAFC, --muted #94A3B8, --border #1E293B, --topbar-bg #0B1120, --topbar-ink #F8FAFC, --topbar-border #1E293B, --topbar-chip-bg rgba(255,255,255,.08), --topbar-chip-border rgba(148,163,184,.32), --ok #10B981, --ok-soft rgba(16,185,129,.16), --warn #FBBF24, --warn-soft #312307, --danger #F87171, --danger-soft #450A0A, --ok-ink #34D399, --warn-ink #FBBF24, --danger-ink #FB7185.

amoled / forest / high-contrast: identical to base (abhyas-dark values).

