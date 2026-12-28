---
description: Phase 6 (Theme Editor & Design System) fully implemented across PHP API, Android admin, and JS web admin.
mode: passive
scope: project
updated: 2026-12-28
---

Phase 6 — Theme Editor & Design System: COMPLETE

• 6.1 Global design tokens — ThemeTokens.php: full token contract (color, typography, spacing, radius, shadow, layout, header, footer, navigation, cta groups), validate/sanitize/migrate/defaults/emitCssVars, WCAG contrast check, revision history (max 20)
• 6.2 Live preview — ThemePreviewActivity.kt: fetches tokens + CSS, applies to native preview canvas, viewport toggles (phone/tablet/desktop), publish/reset/discard actions
• 6.3 Header/footer/navigation — ThemeTokens groups: header (logoUrl, siteTitle, sticky, height, colors), footer (copyright, links, colors, height), navigation (links, cta, sticky, mobileBreakpoint)
• 6.4 Page overrides and presets — ThemePresets.php: shipped presets (corporate/educational/minimal, light/dark), validate/sanitize/migrate, import/export
• 6.5 Validation and rollback — ThemeTokens::validate/sanitize, ThemeCss::validateCss/sanitizeCss, theme token + CSS revisions, restore from revision
• 6.6 Safe customization — ThemeCss.php: max 10 KB CSS, blocked patterns (@import, javascript:, expression(), -moz-binding, etc.), allowed at-rules (@media/@supports/@keyframes/@font-face), !important stripped
• 6.7 Cross-platform application — ThemeCss::getPublishedCss() + ThemeTokens::emitCssVars(), same tokens/CSS on web portal + Android + builder preview

FIXES APPLIED:
• Added missing `theme/presets/reset-draft` route + `themePresetsResetDraft()` method in AdminApiController.php (JS was calling it but route didn't exist)
• Added missing `publishThemeTokens()` function declaration in AdminPanelManager.kt (orphaned try block without function header)

Verification: php -l clean on AdminApiController.php and index.php; pnpm run build:php successful.