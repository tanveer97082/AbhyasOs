<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
use App\Support\ThemeCss;
use App\Support\ThemeTokens;

/** @var string $activePage */
/** @var string $pageTitle */
/** @var string $contentView */
/** @var array<string, string> $siteSettings */
/** @var string $siteTitle */
/** @var bool $guestAccessEnabled */
/** @var array<int, array<string, string>> $classes */
/** @var bool $maintenanceMode */
/** @var string $maintenanceBannerText */

function portalRoleLabel(string $role): string
{
    return match (strtolower(trim($role))) {
        'super_admin' => 'Super Admin',
        'content_admin' => 'Content Admin',
        'moderator' => 'Moderator',
        'teacher' => 'Teacher',
        'reviewer' => 'Reviewer',
        'support' => 'Support',
        'analyst' => 'Analyst',
        'topper' => 'Topper',
        'guest' => 'Guest',
        default => 'Student',
    };
}

$ssrUserData = is_array($ssrUser ?? null) ? $ssrUser : null;
$activeSsrClass = (string) ($ssrClass ?? 'class12');
$ssrClassLabels = [];
foreach ($classes as $clsRow) {
    if (isset($clsRow['id'], $clsRow['label'])) {
        $ssrClassLabels[(string) $clsRow['id']] = (string) $clsRow['label'];
    }
}
$activeSsrClassLabel = $ssrClassLabels[$activeSsrClass] ?? 'Class 12 BSEB';
$ssrUserJson = $ssrUserData !== null
    ? (json_encode($ssrUserData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '')
    : '';

function assetUrl(string $path): string
{
    $clean = '/' . ltrim($path, '/');
    $publicDir = dirname(__DIR__) . '/public';
    $srcFull = $publicDir . $clean;
    $srcMtime = is_file($srcFull) ? @filemtime($srcFull) : false;
    // Prefer built dist/ bundles only in production. In every other environment
    // (local/dev/staging) always serve the source file so a stale dist/ build
    // can never shadow fixed source code. Defaults to production behaviour.
    $preferDist = strtolower(\App\Config\Env::get('APP_ENV', 'production')) === 'production';

    if (str_starts_with($clean, '/assets/js/') && !str_starts_with($clean, '/assets/js/dist/')) {
        if ($preferDist) {
            $distRel = '/assets/js/dist/' . substr($clean, strlen('/assets/js/'));
            $distFull = $publicDir . $distRel;
            $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
            if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
                return $distRel . '?v=' . $distMtime;
            }
        }
    } elseif (str_starts_with($clean, '/assets/css/') && !str_starts_with($clean, '/assets/css/dist/')) {
        if ($preferDist) {
            $distRel = '/assets/css/dist/' . substr($clean, strlen('/assets/css/'));
            $distFull = $publicDir . $distRel;
            $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
            if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
                return $distRel . '?v=' . $distMtime;
            }
        }
    }

    if ($srcMtime !== false) {
        return $clean . '?v=' . $srcMtime;
    }
    return $clean;
}

function portalSvg(string $name, string $class = 'ui-svg'): string
{
    if ($name === 'brand') {
        return '<svg class="' . Http::esc($class) . '" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            . '<defs><linearGradient id="abh-php-g1" x1="21" y1="38" x2="43" y2="18" gradientUnits="userSpaceOnUse">'
            . '<stop stop-color="var(--brand, #10B981)"/><stop offset="0.5" stop-color="#14B8A6"/><stop offset="1" stop-color="var(--accent-spark, #22D3EE)"/>'
            . '</linearGradient></defs>'
            . '<rect x="1" y="1" width="62" height="62" rx="16" fill="#0F172A" stroke="var(--border-strong, #334155)" stroke-width="2"/>'
            . '<circle cx="32" cy="12.5" r="2.2" fill="#34D399"/>'
            . '<path d="M21.75 37.5 L30.25 19.5 C31 17.875 33 17.875 33.75 19.5 L42.25 37.5" stroke="url(#abh-php-g1)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'
            . '<path d="M14.25 45 C20.25 42 26.25 43 32 46.75 C37.75 43 43.75 42 49.75 45" stroke="#F8FAFC" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
            . '<path d="M19.75 50.25 C24 48.5 28.25 49.25 32 51.5 C35.75 49.25 40 48.5 44.25 50.25" stroke="#38BDF8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.7"/>'
            . '</svg>';
    }

    $paths = [
        'dashboard' => '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        'notes' => '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        'flashcards' => '<rect x="2" y="6" width="16" height="12" rx="2"/><path d="M6 2h14a2 2 0 0 1 2 2v12"/>',
        'revision' => '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
        'cbt' => '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        'community' => '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        'analytics' => '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        'bookmarks' => '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
        'feeds' => '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
        'team' => '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'admin' => '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        'menu' => '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
        'sun' => '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
        'moon' => '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
        'x' => '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        'globe' => '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
        'copy' => '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        'share' => '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
        'search' => '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        'settings' => '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        'leaderboard' => '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
        'syllabus' => '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
        'exams' => '<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M5 10.5v5.5a7 3 0 0 0 14 0v-5.5"/><path d="M21 7.5v6"/>',
        'ai-class' => '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
        'print' => '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
        'more' => '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
        'eye' => '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        'eye-off' => '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    ];
    $d = $paths[$name] ?? $paths['dashboard'];
    return '<svg class="' . Http::esc($class) . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
}

$navItems = [
    ['id' => 'dashboard', 'href' => '/dashboard', 'label' => 'Dashboard'],
    ['id' => 'notes', 'href' => '/notes', 'label' => 'Notes'],
    ['id' => 'flashcards', 'href' => '/flashcards', 'label' => 'Flashcards'],
    ['id' => 'revision', 'href' => '/revision', 'label' => 'Revision'],
    ['id' => 'cbt', 'href' => '/cbt', 'label' => 'CBT'],
    ['id' => 'community', 'href' => '/community', 'label' => 'Community'],
    ['id' => 'analytics', 'href' => '/analytics', 'label' => 'Analytics'],
    ['id' => 'feeds', 'href' => '/feeds', 'label' => 'Feeds'],
    ['id' => 'team', 'href' => '/team', 'label' => 'Team'],
    ['id' => 'admin', 'href' => '/admin', 'label' => 'Admin'],
];

$drawerStudyItems = [
    ['id' => 'dashboard', 'href' => '/dashboard', 'label' => 'Dashboard'],
    ['id' => 'notes', 'href' => '/notes', 'label' => 'Notes'],
    ['id' => 'flashcards', 'href' => '/flashcards', 'label' => 'Flashcards'],
    ['id' => 'revision', 'href' => '/revision', 'label' => 'Revision'],
    ['id' => 'cbt', 'href' => '/cbt', 'label' => 'CBT'],
    ['id' => 'analytics', 'href' => '/analytics', 'label' => 'Analytics'],
];

$drawerPortalItems = [
    ['id' => 'exams', 'href' => '/exams', 'label' => 'Entrance & Board Exams'],
    ['id' => 'syllabus', 'href' => '/syllabus', 'label' => 'Syllabus & Calendar'],
    ['id' => 'leaderboard', 'href' => '/leaderboard', 'label' => 'Leaderboard'],
    ['id' => 'feeds', 'href' => '/feeds', 'label' => 'Official Feeds'],
    ['id' => 'bookmarks', 'href' => '/revision#bookmarks', 'label' => 'Saved Bookmarks'],
    ['id' => 'community', 'href' => '/community', 'label' => 'Community Chat'],
    ['id' => 'team', 'href' => '/team', 'label' => 'Team Hub'],
    ['id' => 'ai-class', 'href' => '/ai-class', 'label' => 'AI Online Class'],
    ['id' => 'print', 'href' => '/print', 'label' => 'Print Studio'],
    ['id' => 'settings', 'href' => '/settings', 'label' => 'Settings & Profile'],
    ['id' => 'admin', 'href' => '/admin', 'label' => 'Admin Console'],
];

$bottomTabs = [
    ['id' => 'dashboard', 'href' => '/dashboard', 'label' => 'Dashboard'],
    ['id' => 'notes', 'href' => '/notes', 'label' => 'Notes & E-Books'],
    ['id' => 'revision', 'href' => '/revision', 'label' => 'Revision'],
    ['id' => 'cbt', 'href' => '/cbt', 'label' => 'Tests & Sets'],
    ['id' => 'community', 'href' => '/community', 'label' => 'Community'],
];
?>
<?php
$appEmbed = (($_GET['app_embed'] ?? '') === '1');
$reqThemeRaw = strtolower(trim((string) ($_GET['theme'] ?? '')));
$reqThemeMap = [
    'abhyas-light' => 'light',
    'abhyas-dark' => 'dark',
    'amoled' => 'dark',
    'forest' => 'dark',
    'high-contrast' => 'dark',
    'navy' => 'midnight',
];
$reqTheme = $reqThemeMap[$reqThemeRaw] ?? $reqThemeRaw;
$defaultTheme = in_array(($siteSettings['default_theme'] ?? 'light'), ['light', 'dark', 'cyber', 'eye-shield', 'editorial', 'sepia', 'midnight'], true)
    ? $siteSettings['default_theme']
    : 'light';
if ($appEmbed && in_array($reqTheme, ['light', 'dark', 'cyber', 'eye-shield', 'editorial', 'sepia', 'midnight'], true)) {
    $defaultTheme = $reqTheme;
}
$bsTheme = in_array($defaultTheme, ['dark', 'midnight', 'cyber', 'eye-shield'], true) ? 'dark' : 'light';
$reqLang = strtolower(trim((string) ($_GET['lang'] ?? '')));
$defaultLang = ($appEmbed && in_array($reqLang, ['hi', 'en'], true))
    ? $reqLang
    : ((($siteSettings['default_language'] ?? 'en') === 'hi') ? 'hi' : 'en');
$faviconHref = trim((string) ($siteSettings['site_favicon'] ?? '/favicon.svg')) ?: '/favicon.svg';
$siteLogoUrl = trim((string) ($siteSettings['site_logo'] ?? ''));
?>
<!DOCTYPE html>
<html lang="<?= Http::esc($defaultLang) ?>" data-theme="<?= Http::esc($defaultTheme) ?>" data-bs-theme="<?= Http::esc($bsTheme) ?>" dir="<?= Http::esc($defaultLang === 'ur' ? 'rtl' : 'ltr') ?>"<?= $appEmbed ? ' data-app-embed="1"' : '' ?>>
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; style-src 'self' https://fonts.googleapis.com https://cdn.jsdelivr.net; script-src 'self' https://www.gstatic.com https://www.google.com https://accounts.google.com; connect-src 'self' https://*.firebaseapp.com https://accounts.google.com https://abhyasos.dpdns.org; base-uri 'self'; form-action 'self'; frame-ancestors 'none';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title><?= Http::esc($pageTitle) ?></title>
  <meta name="description" content="AbhyasOS — Class 6–12 BSEB/CBSE + NEET/JEE bilingual notes, topic-scoped MCQs, CBT mocks, flashcards, and team rooms." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preconnect" href="https://accounts.google.com" crossorigin />
  <link rel="preconnect" href="https://www.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="<?= Http::esc(assetUrl('/assets/vendor/bootstrap/css/bootstrap.min.css')) ?>" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" />
  <link rel="stylesheet" href="<?= Http::esc(assetUrl('/assets/css/tokens.css')) ?>" />
  <link rel="preload" as="style" href="<?= Http::esc(assetUrl('/assets/css/app.css')) ?>" onload="this.onload=null;this.rel='stylesheet'">
  <noscript><link rel="stylesheet" href="<?= Http::esc(assetUrl('/assets/css/app.css')) ?>"></noscript>
  <link rel="preload" as="script" href="<?= Http::esc(assetUrl('/assets/js/core.js')) ?>">
  <?php
  // Phase 6.7 — cross-platform theme application (portal output).
  //
  // The published design tokens (site_settings.theme_tokens) are emitted here
  // as :root --tt-* custom properties, and the published custom CSS
  // (site_settings.theme_custom_css, via ThemeCss::getPublishedCss()) as a
  // <style> overlay after the bundled base styles. These are the exact same
  // sources the admin theme editors publish to, the builder preview fetches
  // (GET /api/v1/theme/tokens|css?published=1) and the Android app reads
  // (AdminPanelManager.fetchThemeTokens/fetchThemeCss), so the web portal,
  // builder preview and Android preview all render the same published theme.
  //
  // Fallback contract (Phase 6.7 deliverable 4):
  //   - theme_tokens missing/empty/invalid → ThemeTokens::defaults() supplies
  //     the bundled light (or dark) defaults, so --tt-* variables always exist.
  //   - theme_custom_css missing/empty (or DB unavailable) → no overlay is
  //     emitted and the bundled tokens.css/app.css apply unchanged.
  //
  // The custom CSS is embedded verbatim rather than htmlspecialchars(): HTML
  // entities are not decoded inside <style>, so escaping would corrupt quoted
  // values (content: "…", [attr="…"]). This is safe because the server-side
  // sanitizer (ThemeCss::sanitizeCss) forbids "<" and control characters in
  // selectors and values, and getPublishedCss() defensively strips any
  // "</style>" sequence — the CSS cannot break out of the style element.
  //
  // Scope: this layout renders learner-facing pages only (dashboard, notes,
  // CBT, …). The admin console (views/admin.php) is rendered by its own
  // template and deliberately does NOT get this overlay — admins preview the
  // theme inside the admin panels instead.
  $themeTokensRaw = trim((string) ($siteSettings['theme_tokens'] ?? ''));
  $themeTokensDecoded = $themeTokensRaw !== '' ? json_decode($themeTokensRaw, true) : null;
  $themeTokensOut = is_array($themeTokensDecoded)
      ? ThemeTokens::sanitize($themeTokensDecoded)
      : ThemeTokens::defaults($defaultTheme === 'dark' ? 'dark' : 'light');
  echo ThemeTokens::emitCssVars($themeTokensOut);
  if (is_array($themeTokensDecoded)) {
      $escapedDefaultTheme = Http::esc($defaultTheme);
      echo '<style id="abhyasos-theme-token-map">'
          . 'html[data-theme="' . $escapedDefaultTheme . '"] {'
          . ' --bg: var(--tt-color-bg, #f8fafc);'
          . ' --bg-app: var(--tt-color-bg, #f8fafc);'
          . ' --surface: var(--tt-color-surface, #ffffff);'
          . ' --card: var(--tt-color-surface, #ffffff);'
          . ' --bg-card: var(--tt-color-surface, #ffffff);'
          . ' --elev: var(--tt-color-surface-subtle, #f1f5f9);'
          . ' --surface-subtle: var(--tt-color-surface-subtle, #f1f5f9);'
          . ' --bg-elevated: var(--tt-color-surface-subtle, #f1f5f9);'
          . ' --ink: var(--tt-color-ink, #0f172a);'
          . ' --text-primary: var(--tt-color-ink, #0f172a);'
          . ' --ink-2: var(--tt-color-ink-2, #334155);'
          . ' --muted: var(--tt-color-muted, #475569);'
          . ' --text-secondary: var(--tt-color-muted, #475569);'
          . ' --border: var(--tt-color-border, #e2e8f0);'
          . ' --border-subtle: var(--tt-color-border, #e2e8f0);'
          . ' --border-strong: var(--tt-color-border-strong, #cbd5e1);'
          . ' --brand: var(--tt-color-brand, #059669);'
          . ' --accent-primary: var(--tt-color-brand, #059669);'
          . ' --brand-hover: var(--tt-color-brand-hover, #047857);'
          . ' --brand-dark: var(--tt-color-brand-hover, #047857);'
          . ' --ok: var(--tt-color-ok, #059669);'
          . ' --ok-soft: var(--tt-color-ok-soft, #ecfdf5);'
          . ' --ok-ink: var(--tt-color-ok-ink, #047857);'
          . ' --warn: var(--tt-color-warn, #b45309);'
          . ' --warn-soft: var(--tt-color-warn-soft, #fef3c7);'
          . ' --warn-ink: var(--tt-color-warn-ink, #b45309);'
          . ' --danger: var(--tt-color-danger, #b91c1c);'
          . ' --danger-soft: var(--tt-color-danger-soft, #fee2e2);'
          . ' --danger-ink: var(--tt-color-danger-ink, #be123c);'
          . ' --ring: var(--tt-color-ring, rgba(5, 150, 105, 0.24));'
          . ' }'
          . '</style>' . "\n";
  }
  $publishedCustomCss = ThemeCss::getPublishedCss();
  if ($publishedCustomCss !== '') {
      echo '<style id="abhyasos-theme-custom-css">' . $publishedCustomCss . '</style>' . "\n";
  }
  ?>
  <link rel="manifest" href="<?= Http::esc(assetUrl('/manifest.webmanifest')) ?>" />
  <link rel="icon" href="<?= Http::esc(assetUrl('/favicon.svg')) ?>" />
  <link rel="apple-touch-icon" sizes="180x180" href="<?= Http::esc(assetUrl('/icons/apple-touch-icon.png')) ?>" />
  <meta name="theme-color" content="#10B981" />
  <meta name="apple-mobile-web-app-capable" content="yes" />

  <?php
  $appletConfig = [];
  $appletConfigPath = dirname(__DIR__, 3) . '/firebase-applet-config.json';
  if (is_file($appletConfigPath)) {
      $parsed = json_decode((string) file_get_contents($appletConfigPath), true);
      if (is_array($parsed)) {
          $appletConfig = $parsed;
      }
  }
  $firebaseApiKey = \App\Config\Env::get('FIREBASE_API_KEY', '');
  if ($firebaseApiKey === '' && is_string($appletConfig['apiKey'] ?? null)) {
      $firebaseApiKey = $appletConfig['apiKey'];
  }
  $firebaseAuthDomain = \App\Config\Env::get('FIREBASE_AUTH_DOMAIN', '');
  if ($firebaseAuthDomain === '') {
      $firebaseAuthDomain = is_string($appletConfig['authDomain'] ?? null) && $appletConfig['authDomain'] !== ''
          ? $appletConfig['authDomain']
          : 'gen-lang-client-03527469-7aaf8.firebaseapp.com';
  }
  $googleClientId = \App\Config\Env::get('GOOGLE_CLIENT_ID', '');
  if ($googleClientId === '' && is_string($appletConfig['oAuthClientId'] ?? null)) {
      $googleClientId = $appletConfig['oAuthClientId'];
  }
  $googleOneTapEnabled = \App\Config\Env::get('GOOGLE_ONE_TAP_ENABLED', '1') !== '0' && $googleClientId !== '';
  ?>
  <!-- Firebase SDK & Google One Tap (for Google Sign-In on PHP portal) -->
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js" defer></script>
  <?php if ($googleOneTapEnabled): ?>
    <script src="https://accounts.google.com/gsi/client" async defer></script>
  <?php endif; ?>
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="AbhyasOS" />
  <meta name="csrf-token" content="<?= Http::esc(SessionService::csrfToken()) ?>" />
</head>
<body data-page="<?= Http::esc($activePage) ?>" data-guest-access="<?= ($guestAccessEnabled ?? true) ? '1' : '0' ?>" data-ssr-class="<?= Http::esc($activeSsrClass) ?>"<?= $ssrUserJson !== '' ? ' data-ssr-user="' . Http::esc($ssrUserJson) . '"' : '' ?>>
  <a href="#main-content" class="skip-to-content">Skip to main content</a>

  <!-- PWA Install App banner (hidden by default; shown by JS only when installable) -->
  <div id="pwaInstallBanner" hidden class="install-banner" aria-label="Install App"
       style="position:sticky;top:0;z-index:1050;background:var(--surface,#ffffff);border-bottom:1px solid var(--border,#e2e8f0);color:var(--ink,#0f172a);display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 16px;flex-wrap:wrap;">
    <div>
      <div style="font-weight:700;" data-i18n="pwaInstallTitle">Install AbhyasOS</div>
      <div style="font-size:0.85rem;opacity:0.9;" data-i18n="pwaInstallDesc">Install AbhyasOS to use it like a native app — works offline, launches faster, and adds a home-screen icon.</div>
    </div>
    <div class="actions" style="display:flex;gap:8px;">
      <button type="button" id="pwaInstallCloseBtn" class="btn btn-outline-secondary btn-sm" data-i18n="pwaInstallClose">Close</button>
      <button type="button" id="pwaInstallBtn" class="btn btn-primary btn-sm" data-i18n="pwaInstall">Install App</button>
    </div>
  </div>

  <nav class="navbar navbar-expand-lg" data-bs-theme="<?= Http::esc($bsTheme) ?>" aria-label="Main navigation">
    <div class="container-fluid">
      <a class="navbar-brand d-flex align-items-center gap-2" href="/dashboard">
        <?php if ($siteLogoUrl !== ''): ?>
          <picture>
            <source srcset="<?= Http::esc($siteLogoUrl . '.webp') ?>" type="image/webp">
            <img src="<?= Http::esc($siteLogoUrl) ?>" alt="AbhyasOS logo" class="abhyas-logo-svg" style="object-fit:contain;border-radius:6px;" loading="lazy" width="34" height="34">
          </picture>
        <?php else: ?>
          <span class="abhyas-logo-svg" style="width:34px;height:34px;display:inline-block;"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
        <?php endif; ?>
        <span class="navbar-brand-wordmark d-none d-sm-inline">Abhyas<span class="brand-wordmark-os">OS</span></span>
      </a>
      <button class="navbar-toggler" type="button" data-bs-toggle="offcanvas" data-bs-target="#abhyasOffcanvas" aria-controls="abhyasOffcanvas" aria-expanded="false" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"></span>
      </button>
      <div class="collapse navbar-collapse" id="abhyasNavbar">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0" id="primaryNav">
          <?php foreach ($navItems as $item): ?>
            <?php if ($item['id'] === 'admin' && !$canAccessAdmin) continue; ?>
            <li class="nav-item">
              <a class="nav-link<?= $activePage === $item['id'] ? ' active' : '' ?>" href="<?= Http::esc($item['href']) ?>" data-nav-key="<?= Http::esc($item['id']) ?>" data-bs-dismiss="offcanvas">
                <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
                <span class="nav-text d-none d-sm-inline"><?= Http::esc($item['label']) ?></span>
              </a>
            </li>
          <?php endforeach; ?>
          <li class="nav-item">
            <a class="nav-link" href="/download" data-bs-dismiss="offcanvas">
              <i class="bi bi-download me-1"></i><span class="d-none d-sm-inline">Download APK</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="https://github.com/abhyasos/abhyasos" target="_blank" rel="noopener noreferrer" data-bs-dismiss="offcanvas">
              <i class="bi bi-github me-1"></i><span class="d-none d-sm-inline">GitHub</span>
            </a>
          </li>
          <?php if ($ssrUserData === null): ?>
            <li class="nav-item">
              <?php if ($activePage === 'login'): ?>
                <a class="nav-link" href="/login">Sign In</a>
              <?php else: ?>
                <a class="nav-link" href="#" onclick="window.AbhyasApp?.openAuthModal?.();return false;" data-bs-dismiss="offcanvas">Sign In</a>
              <?php endif; ?>
            </li>
          <?php else: ?>
            <li class="nav-item dropdown">
              <a class="nav-link dropdown-toggle d-flex align-items-center text-decoration-none" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account">
                <span class="user-avatar rounded-circle bg-primary text-white d-flex align-items-center justify-content-center me-2" style="width:28px;height:28px;font-size:12px;line-height:1;">
                  <?= Http::esc(mb_strtoupper(mb_substr(trim((string) ($ssrUserData['name'] ?? 'A')), 0, 1, 'UTF-8') ?: 'A', 'UTF-8')) ?>
                </span>
                <span class="d-none d-sm-inline" id="navUserName"><?= Http::esc((string) ($ssrUserData['name'] ?? 'Student')) ?></span>
              </a>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><a class="dropdown-item" href="/settings"><i class="bi bi-gear me-2"></i>Settings &amp; Profile</a></li>
                <?php if ($canAccessAdmin): ?>
                  <li><a class="dropdown-item" href="/admin"><i class="bi bi-shield-fill me-2"></i>Admin Console</a></li>
                <?php endif; ?>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item text-danger" href="/logout"><i class="bi bi-box-arrow-right me-2"></i>Sign Out</a></li>
              </ul>
            </li>
          <?php endif; ?>
        </ul>
      </div>
      <div class="d-flex align-items-center gap-2">
        <button type="button" id="globalSearchBtn" class="icon-btn btn" title="Global Search (chapters, topics, formulas, notices)" aria-label="Global Search">
          <?= portalSvg('search', 'ui-svg ui-svg-sm') ?>
        </button>
        <select id="quickClassSwitcher" class="form-select form-select-sm" aria-label="Quick class switcher">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $activeSsrClass ? ' selected' : '' ?>>
              <?= Http::esc($cls['label']) ?>
            </option>
          <?php endforeach; ?>
        </select>
        <button type="button" id="themeToggle" class="icon-btn btn" title="Switch Light / Dark theme" aria-label="Switch Light or Dark theme">
          <span id="themeToggleIcon"><?= portalSvg('moon', 'ui-svg ui-svg-sm') ?></span>
        </button>
      </div>
    </div>
  </nav>

  <!-- Bootstrap Offcanvas Navigation (replaces custom slide-over drawer) -->
  <div class="offcanvas offcanvas-start" tabindex="-1" id="abhyasOffcanvas" aria-labelledby="abhyasOffcanvasLabel" style="--bs-offcanvas-width: 320px;">
    <div class="offcanvas-header">
      <h5 class="offcanvas-title" id="abhyasOffcanvasLabel" style="color:var(--ink);">
        <span class="me-2" style="width:28px;height:28px;display:inline-block;"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>AbhyasOS
      </h5>
      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas" aria-label="Close navigation"></button>
    </div>
    <div class="offcanvas-body">
      <ul class="nav flex-column mb-3">
        <?php foreach ($drawerStudyItems as $item): ?>
          <li class="nav-item mb-1">
            <a class="nav-link<?= $activePage === $item['id'] ? ' active' : '' ?>" href="<?= Http::esc($item['href']) ?>" data-nav-key="<?= Http::esc($item['id']) ?>" data-bs-dismiss="offcanvas">
              <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
              <span class="nav-text"><?= Http::esc($item['label']) ?></span>
            </a>
          </li>
        <?php endforeach; ?>
      </ul>
      <ul class="nav flex-column mb-3">
        <?php foreach ($drawerPortalItems as $item): ?>
          <?php if ($item['id'] === 'admin' && !$canAccessAdmin) continue; ?>
          <li class="nav-item mb-1">
            <a class="nav-link<?= $activePage === $item['id'] ? ' active' : '' ?>" href="<?= Http::esc($item['href']) ?>" data-nav-key="<?= Http::esc($item['id']) ?>" data-bs-dismiss="offcanvas">
              <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
              <span class="nav-text"><?= Http::esc($item['label']) ?></span>
            </a>
          </li>
        <?php endforeach; ?>
      </ul>
      <hr class="border-1 mb-3" style="border-color:var(--border-subtle);">
      <div class="mb-3">
        <span class="d-block small text-muted mb-2" style="font-size:12px; color:var(--ink-2);" data-i18n="drawerTheme">Theme</span>
        <div class="d-grid gap-1">
          <?php $offcanvasThemes = [
            'light' => 'Studio Light',
            'dark' => 'Obsidian Dark',
            'sepia' => 'Warm Sepia',
            'editorial' => 'Editorial Paper',
            'midnight' => 'Midnight Slate',
            'cyber' => 'Cyber Contrast',
            'eye-shield' => 'Amber Eye-Shield',
          ]; ?>
          <?php foreach ($offcanvasThemes as $ocKey => $ocLabel): ?>
            <button type="button" class="btn btn-outline-secondary btn-sm<?= $defaultTheme === $ocKey ? ' active' : '' ?>" data-theme="<?= Http::esc($ocKey) ?>" title="<?= Http::esc($ocLabel) ?>" onclick="applyTheme('<?= Http::esc($ocKey) ?>'); this.closest('.d-grid').querySelectorAll('.btn[data-theme]').forEach(function(b){b.classList.remove('active');}); this.classList.add('active');" aria-pressed="<?= $defaultTheme === $ocKey ? 'true' : 'false' ?>">
              <?= Http::esc($ocLabel) ?>
            </button>
          <?php endforeach; ?>
        </div>
      </div>
      <hr class="border-1 mb-3" style="border-color:var(--border-subtle);">
      <div class="d-grid gap-2 mb-3">
        <a class="btn btn-success" href="/download"><i class="bi bi-download me-2"></i>Download APK</a>
        <a class="btn btn-outline-secondary" href="https://github.com/abhyasos/abhyasos" target="_blank" rel="noopener noreferrer"><i class="bi bi-github me-2"></i>View on GitHub</a>
      </div>
      <?php if ($ssrUserData !== null): ?>
        <div class="d-grid gap-2">
          <a class="btn btn-outline-primary" href="/settings"><i class="bi bi-person me-2"></i><?= Http::esc((string) ($ssrUserData['name'] ?? 'Profile')) ?></a>
          <a class="btn btn-danger" href="/logout"><i class="bi bi-box-arrow-right me-2"></i>Sign Out</a>
        </div>
      <?php else: ?>
        <div class="d-grid gap-2">
          <?php if ($activePage === 'login'): ?>
            <a class="btn btn-outline-primary" href="/login"><i class="bi bi-box-arrow-in-right me-2"></i>Sign In</a>
          <?php else: ?>
            <a class="btn btn-outline-primary" href="#" onclick="window.AbhyasApp?.openAuthModal?.();return false;"><i class="bi bi-box-arrow-in-right me-2"></i>Sign In</a>
          <?php endif; ?>
        </div>
      <?php endif; ?>
    </div>
  </div>

  <div id="appToastRegion" class="toast-region" aria-live="polite" aria-atomic="true"></div>

  <!-- Global Search Modal (chapters, topics, formulas, notices) -->
  <div id="globalSearchModal" class="modal" hidden role="dialog" aria-modal="true" aria-label="Global Search">
    <div class="modal-card search-modal-card stack">
      <div class="modal-head" style="margin-bottom:10px;">
        <h2 id="searchModalTitle" data-i18n="searchTitle" style="margin:0;">Global Search</h2>
        <button type="button" id="searchModalClose" class="icon-btn" aria-label="Close"><?= portalSvg('x', 'ui-svg ui-svg-sm') ?></button>
      </div>
      <label class="field" style="margin:0 0 10px;">
        <span data-i18n="searchLabel" style="font-size:12px;">Search chapters, topics, formulas, notices</span>
        <input type="text" id="globalSearchInput" data-i18n-placeholder="searchPh" placeholder="e.g. Electrostatics, Photosynthesis, BSEB notice" autocomplete="off" />
      </label>
      <div id="globalSearchResults" style="flex:1; overflow-y:auto; gap:8px;"></div>
      <p id="globalSearchEmpty" class="muted empty-state" data-i18n="searchEmpty" hidden style="padding:16px; text-align:center;">No results found.</p>
    </div>
  </div>

  <!-- Cookie / Privacy Consent Banner (dismissible, stored in localStorage) -->
  <div id="cookieBanner" class="cookie-banner" hidden role="dialog" aria-label="Cookie consent">
    <div class="cookie-banner-card card stack">
      <p class="cookie-text">
        <span id="cookieTextBody" data-i18n="cookieText">AbhyasOS uses essential cookies to keep your session, test progress, and preferences (language, theme) working. No personal data is shared with third parties.</span>
        <a href="/privacy" id="cookiePrivacyLink" data-i18n="cookiePrivacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
      </p>
      <div class="actions" style="justify-content:flex-end; gap:8px; margin-top:8px;">
        <button type="button" id="cookieAcceptBtn" class="btn btn-primary btn-sm" data-i18n="cookieAgree">I Agree</button>
      </div>
    </div>
  </div>

  <?php if (!empty($siteSettings['countdown_banner_enabled']) && ($siteSettings['countdown_banner_text'] !== '' || !empty($siteSettings['countdown_banner_text_hi']))): ?>
    <div id="siteCountdownBanner" class="countdown-banner" role="status" aria-live="polite"
         data-text-en="<?= Http::esc($siteSettings['countdown_banner_text'] ?? '') ?>"
         data-text-hi="<?= Http::esc($siteSettings['countdown_banner_text_hi'] ?? '') ?>">
      <?= Http::esc(($defaultLang === 'hi' && !empty($siteSettings['countdown_banner_text_hi'])) ? $siteSettings['countdown_banner_text_hi'] : ($siteSettings['countdown_banner_text'] ?? '')) ?>
    </div>
  <?php endif; ?>

  <main id="main-content" class="container main-content">
    <?php if (!empty($maintenanceMode)): ?>
      <div class="card empty-state">
        <h2>Maintenance</h2>
        <p><?= Http::esc($maintenanceBannerText ?? 'Site is under maintenance. Please check back shortly.') ?></p>
      </div>
    <?php else: ?>
      <div id="guestGateBanner" class="card stack" hidden>
        <h2 data-i18n="guestGateTitle">Sign in required</h2>
        <p class="muted" data-i18n="guestGateDesc">Guest access is currently disabled by the administrator. Please sign in to continue.</p>
        <div class="actions no-print">
          <button type="button" id="guestGateSignInBtn" class="btn btn-primary btn-sm" data-i18n="signIn">Sign In</button>
        </div>
      </div>
      <?php require $contentView; ?>
    <?php endif; ?>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span id="footerCopy">AbhyasOS</span>
      <span class="mx-2" aria-hidden="true">·</span>
      <a href="<?= Http::esc(\App\Config\Env::get('GITHUB_REPO', 'https://github.com/abhyasos/abhyasos')) ?>" target="_blank" rel="noopener noreferrer" class="text-decoration-none">
        <i class="bi bi-github"></i> GitHub
      </a>
      <span id="sessionIndicator" class="muted">Guest session</span>
    </div>
  </footer>

  <!-- Mobile Bottom Navigation (5 unified tabs; drawer opens via top-left menu) -->
  <nav class="bottom-nav mobile-only" aria-label="Mobile Navigation">
    <?php foreach ($bottomTabs as $bt): ?>
      <a href="<?= Http::esc($bt['href']) ?>"
         data-bottom-key="<?= Http::esc($bt['id']) ?>"
         class="bottom-tab<?= $activePage === $bt['id'] ? ' is-active' : '' ?>">
        <?= portalSvg($bt['id'], 'ui-svg ui-svg-sm') ?>
        <span class="bottom-tab-lbl"><?= Http::esc($bt['label']) ?></span>
      </a>
    <?php endforeach; ?>
  </nav>

  <!-- Auth Modal (Persistent HttpOnly PHP session cookie + CSRF token) -->
  <?php
  $firebaseConfig = [
      'apiKey' => $firebaseApiKey,
      'authDomain' => $firebaseAuthDomain ?: \App\Config\Env::get('FIREBASE_AUTH_DOMAIN', ''),
      'projectId' => \App\Config\Env::get('FIREBASE_PROJECT_ID', ''),
      'storageBucket' => \App\Config\Env::get('FIREBASE_STORAGE_BUCKET', ''),
      'messagingSenderId' => \App\Config\Env::get('FIREBASE_MESSAGING_SENDER_ID', ''),
      'appId' => \App\Config\Env::get('FIREBASE_APP_ID', ''),
      'measurementId' => \App\Config\Env::get('FIREBASE_MEASUREMENT_ID', ''),
  ];
  ?>
  <div id="authModal" class="modal" hidden data-firebase-config="<?= Http::esc(json_encode($firebaseConfig, JSON_UNESCAPED_SLASHES)) ?>" data-google-client-id="<?= Http::esc($googleClientId) ?>" data-google-one-tap="<?= $googleOneTapEnabled ? '1' : '0' ?>">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
      <div class="modal-head">
        <h2 id="authModalTitle" data-i18n="authTitleLogin">Sign in to AbhyasOS</h2>
        <button type="button" id="authModalClose" class="icon-btn" aria-label="Close">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <div class="tabs" role="tablist" aria-label="Account mode">
        <button type="button" class="tab is-active" data-auth-tab="login" data-i18n="signIn" role="tab" aria-selected="true" tabindex="0">Sign In</button>
        <button type="button" class="tab" data-auth-tab="register" data-i18n="authCreateAccount" role="tab" aria-selected="false" tabindex="-1">Create Account</button>
      </div>
      <form id="authForm" class="stack" method="post" action="/api/auth/login">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="field social-signin">
          <button type="button" id="authGoogleBtn" class="btn btn-social w-100" style="width:100%; margin-bottom:10px;">
            <span style="display:inline-flex; align-items:center; gap:8px; width:100%; justify-content:center;">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="display:block;">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.36-1.36-.36-2.09 0-.72.14-1.43.36-2.09H2.18v2.84c1.21 1.43 3.01 2.34 5.06 2.34 1.58 0 3.07-.54 4.16-1.49l1.9 1.85c-1.72 1.37-3.86 2.14-6.2 2.14z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.57 4.16 1.49l1.9-1.85C16.5 3.36 14.29 2 12 2 7.7 2 3.99 4.47 2.18 7.09H5.84c1.03-1.13 2.49-1.82 4.16-1.82z"/>
              </svg>
              <span data-i18n="authGoogleBtn">Continue with Google</span>
            </span>
          </button>
          <p class="muted" data-i18n="authOrEmail" style="text-align:center; font-size:12px; margin:4px 0 0;">or sign in with email below</p>
        </div>
        <hr style="border:none; border-top:1px solid var(--border); margin:10px 0;">
        <label class="field" id="authNameWrap" hidden>
          <span data-i18n="authFullName">Full Name</span>
          <input type="text" name="name" maxlength="120" data-i18n-placeholder="authFullNamePh" placeholder="Student name" />
        </label>
        <label class="field">
          <span data-i18n="authEmail">Email</span>
          <input type="email" name="email" required maxlength="190" data-i18n-placeholder="authEmailPh" placeholder="student@example.com" autocomplete="username" />
        </label>
        <div class="field">
          <label for="authPasswordInput" data-i18n="authPassword">Password</label>
          <div style="position:relative; display:flex; align-items:center;">
            <input type="password" id="authPasswordInput" name="password" required maxlength="128" data-i18n-placeholder="authPasswordPh" placeholder="Minimum 8 characters" autocomplete="current-password" aria-describedby="authPasswordHint authStatus" style="padding-right:42px;" />
            <button type="button" id="authPasswordToggle" class="icon-btn" aria-label="Show password" aria-pressed="false" aria-controls="authPasswordInput" style="position:absolute; right:4px; top:50%; transform:translateY(-50%); width:32px; height:32px; min-height:32px; border:none; background:transparent;">
              <?= portalSvg('eye', 'ui-svg ui-svg-sm') ?>
            </button>
          </div>
          <span id="authPasswordHint" data-i18n="authPasswordPh" style="position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0;">Minimum 8 characters</span>
        </div>
        <label class="field" id="authMfaWrap" hidden>
          <span data-i18n="authMfaCode">Authenticator Code (6 digits)</span>
          <input type="text" id="authMfaInput" name="totpCode" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" data-i18n-placeholder="authMfaCodePh" placeholder="Enter 6-digit code" />
        </label>
        <div id="authExtraWrap" class="grid-2" hidden>
          <label class="field">
            <span data-i18n="authClass">Class</span>
            <select name="class">
              <?php foreach (Catalog::all() as $cls): ?>
                <option value="<?= Http::esc($cls['id']) ?>">
                  <?= Http::esc($cls['label']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </label>
          <label class="field">
            <span data-i18n="authMedium">Medium</span>
            <select name="medium">
              <option value="hi" data-i18n="optHindi">Hindi</option>
              <option value="en" data-i18n="optEnglish">English</option>
            </select>
          </label>
        </div>
        <button type="submit" id="authSubmitBtn" class="btn btn-primary" data-i18n="signIn">Sign In</button>
        <p style="margin:2px 0 0;"><a href="/settings#resetRequestForm" id="authForgotLink" class="muted" data-i18n="authForgot" style="font-size:12.5px;">Forgot password?</a></p>
        <p id="authStatus" class="status alert alert-secondary" role="status" aria-live="polite" data-auto-hide="1" hidden style="margin-top:2px;"></p>
      </form>
    </div>
  </div>

  <!-- First-Visit Setup Wizard (Name + Class only) -->
  <div id="setupWizardModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="setupWizardTitle">
      <div class="modal-head">
        <h2 id="setupWizardTitle" data-i18n="setupTitle">Quick Setup</h2>
        <button type="button" id="setupWizardCloseBtn" class="icon-btn" aria-label="Close">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <p id="setupWizardDesc" class="muted" data-i18n="setupDesc">Tell us your name and class to personalize notes, flashcards, and tests. Switch anytime from the top bar.</p>
      <form id="setupWizardForm" class="stack" method="post" action="/api/auth/register">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <label class="field">
          <span data-i18n="setupNameLabel">Your Name</span>
          <input type="text" name="studentName" maxlength="60" data-i18n-placeholder="setupNamePh" placeholder="Enter your name" />
        </label>
        <label class="field">
          <span data-i18n="setupClassLabel">Class / Exam Track</span>
          <select name="studentClass">
            <?php foreach (Catalog::all() as $cls): ?>
              <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
                <?= Http::esc($cls['label']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </label>
        <div class="actions" style="justify-content:space-between; gap:8px;">
          <button type="button" id="setupWizardSkipBtn" class="btn btn-outline-secondary" data-i18n="setupSkip">Skip</button>
          <button type="submit" id="setupWizardSubmitBtn" class="btn btn-primary" data-i18n="setupSubmit">Start Studying</button>
        </div>
      </form>
    </div>
  </div>

  <script nomodule defer src="<?= Http::esc(assetUrl('/assets/js/legacy-banner.js')) ?>"></script>
  <script src="<?= Http::esc(assetUrl('/assets/js/core.js')) ?>" defer></script>
  <script defer>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then(function(reg) { console.log('SW registered:', reg.scope); })
        .catch(function(err) { console.log('SW registration failed:', err); });
    }
  </script>
  <?php
  $routeScripts = match ($activePage) {
      'notes' => ['/assets/js/notes-reader.js'],
      'cbt' => ['/assets/js/cbt-engine.js'],
      'exams' => ['/assets/js/exams.js'],
      'print' => ['/assets/js/print.js'],
      default => ['/assets/js/features.js'],
  };
  foreach ($routeScripts as $scriptPath):
  ?>
    <script src="<?= Http::esc(assetUrl($scriptPath)) ?>" defer></script>
  <?php endforeach; ?>
  <script src="<?= Http::esc(assetUrl('/assets/vendor/bootstrap/js/bootstrap.bundle.min.js')) ?>" defer></script>

  <script defer>
    (function() {
      'use strict';

      var banner = document.getElementById('pwaInstallBanner');
      var installBtn = document.getElementById('pwaInstallBtn');
      var closeBtn = document.getElementById('pwaInstallCloseBtn');
      var promptEvent = null;

      var isStandalone = window.matchMedia('(display-mode: standalone)').matches;
      var isAndroidWebView = window.AbhyasApp !== undefined || document.documentElement.hasAttribute('data-app-embed');
      var dismissed = localStorage.getItem('abhyasos-pwa-install-dismissed') === '1';

      function showBanner() {
        if (!banner || isStandalone || isAndroidWebView || dismissed) {
          return;
        }
        banner.hidden = false;
      }

      function hideBanner() {
        if (banner) {
          banner.hidden = true;
        }
      }

      if ('beforeinstallprompt' in window) {
        window.addEventListener('beforeinstallprompt', function(event) {
          event.preventDefault();
          promptEvent = event;
          showBanner();
        });
      }

      if (installBtn) {
        installBtn.addEventListener('click', function() {
          if (!promptEvent) {
            return;
          }
          promptEvent.prompt().then(function() {
            var choice = promptEvent.userChoice || { outcome: 'dismissed' };
            // choice.outcome === 'accepted' when the user installs the app
            promptEvent = null;
            hideBanner();
          });
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', function() {
          localStorage.setItem('abhyasos-pwa-install-dismissed', '1');
          hideBanner();
        });
      }

      window.addEventListener('appinstalled', function() {
        promptEvent = null;
        hideBanner();
        localStorage.setItem('abhyasos-pwa-install-dismissed', '1');
      });

      showBanner();
    })();
  </script>
</body>
</html>
