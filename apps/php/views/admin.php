<?php
declare(strict_types=1);

use App\Support\Http;
use App\Support\SessionService;

/** @var string $pageTitle */
/** @var array<string, string> $siteSettings */

$defaultLang = (($siteSettings['default_language'] ?? 'en') === 'hi') ? 'hi' : 'en';

function adminSvgIcon(string $name, string $class = 'wp-svg'): string
{
    $paths = [
        'dashboard' => '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        'chapters' => '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8"/><path d="M8 11h6"/>',
        'mcqs' => '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        'mcq-qa-report' => '<path d="M9 11l3 3L22 4"/><circle cx="12" cy="13" r="1"/><path d="M5 19H19a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z"/><polyline points="12 6 12 12 16 14"/>',
        'media' => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
        'feeds' => '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
        'teams' => '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'users' => '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
        'access-reviews' => '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
        'reports' => '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
        'my-reports' => '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
        'report-submission' => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>',
        'bilingual-report' => '<path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10H7v2h10zm0-4H7v2h10zM7 9v2H7V9z"/>',
        'import-provenance' => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        'security' => '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'builder' => '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
        'theme-tokens' => '<circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
        'theme-layout' => '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/>',
        'theme-presets' => '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
        'theme-css' => '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
        'appearance' => '<circle cx="12" cy="12" r="3"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M6.34 17.66l-1.41 1.41"/><path d="M19.07 4.93l-1.41 1.41"/>',
        'tools' => '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
        'settings' => '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
        'ai' => '<path d="M12 2a4 4 0 0 1 4 4v2h2a4 4 0 0 1 0 8h-2v2a4 4 0 0 1-8 0v-2H6a4 4 0 0 1 0-8h2V6a4 4 0 0 1 4-4z"/><circle cx="9.5" cy="11.5" r="1"/><circle cx="14.5" cy="11.5" r="1"/>',
        'menu' => '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
        'plus' => '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        'external' => '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
        'logout' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
        'search' => '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        'chevron-down' => '<polyline points="6 9 12 15 18 9"/>',
        'x' => '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        'upload' => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        'download' => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        'refresh' => '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
        'brand' => '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
        'save' => '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
        'shield' => '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        'bold' => '<path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/>',
        'italic' => '<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>',
        'code' => '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
        'list' => '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
        'table' => '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="12" y1="3" x2="12" y2="21"/>',
        'image' => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
        'link' => '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
        'callout' => '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
        'eye' => '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        'split' => '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/>',
        'layout' => '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
        'edit' => '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
        'undo' => '<path d="M21 12a9 9 0 0 0-9-9 9 9 0 0 0-6 2.1"/><path d="M3 12h18"/><polyline points="21 12 15 18 21 24"/>',
        'redo' => '<path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6 2.1"/><path d="M21 12H3"/><polyline points="3 12 9 18 3 24"/>',
        'check-circle' => '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    ];
    $d = $paths[$name] ?? $paths['dashboard'];
    return '<svg class="' . Http::esc($class) . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
}

$menuItems = [
    ['id' => 'dashboard', 'label' => 'Dashboard', 'group' => 'Overview'],
    ['id' => 'search', 'label' => 'Content Search', 'group' => 'Overview'],
    ['id' => 'chapters', 'label' => 'Chapters & Notes', 'group' => 'Content'],
    ['id' => 'mcqs', 'label' => 'MCQ Bank & Tagger', 'group' => 'Content'],
    ['id' => 'mcq-qa-report', 'label' => 'MCQ QA Report', 'group' => 'Content'],
    ['id' => 'media', 'label' => 'Media & Ebooks', 'group' => 'Content'],
    ['id' => 'feeds', 'label' => 'Feeds & Notices', 'group' => 'Content'],
    ['id' => 'teams', 'label' => 'Teams & Batches', 'group' => 'Community'],
    ['id' => 'users', 'label' => 'Users & Roles', 'group' => 'Community'],
    ['id' => 'access-reviews', 'label' => 'Access Reviews', 'group' => 'Community'],
    ['id' => 'reports', 'label' => 'Reports & Mod', 'group' => 'Community'],
    ['id' => 'my-reports', 'label' => 'My Reports', 'group' => 'Community'],
    ['id' => 'report-submission', 'label' => 'Submit Report', 'group' => 'Community'],
    ['id' => 'bilingual-report', 'label' => 'Bilingual Report', 'group' => 'Community'],
    ['id' => 'import-provenance', 'label' => 'Safe Import &amp; Provenance', 'group' => 'Community'],
    ['id' => 'appearance', 'label' => 'Appearance & Flags', 'group' => 'System'],
    ['id' => 'tools', 'label' => 'Tools & Backup', 'group' => 'System'],
    ['id' => 'settings', 'label' => 'Settings', 'group' => 'System'],
    ['id' => 'security', 'label' => 'Security', 'group' => 'System'],
    ['id' => 'ai', 'label' => 'AI Console', 'group' => 'System'],
    ['id' => 'builder', 'label' => 'Page Builder', 'group' => 'System'],
    ['id' => 'theme-tokens', 'label' => 'Design Tokens', 'group' => 'System'],
    ['id' => 'theme-layout', 'label' => 'Header, Footer & Nav', 'group' => 'System'],
    ['id' => 'theme-presets', 'label' => 'Presets', 'group' => 'System'],
    ['id' => 'theme-css', 'label' => 'Custom CSS', 'group' => 'System'],
];

$classOptions = [
    'class12' => 'Class 12 (BSEB)',
    'class12cbse' => 'Class 12 (CBSE)',
    'class11' => 'Class 11 (BSEB)',
    'class11cbse' => 'Class 11 (CBSE)',
    'class10' => 'Class 10',
    'class9' => 'Class 9',
    'class8' => 'Class 8',
    'class7' => 'Class 7',
    'class6' => 'Class 6',
    'neet_jee' => 'NEET / JEE',
];
?>
<!DOCTYPE html>
<html lang="<?= Http::esc($defaultLang) ?>" dir="<?= Http::esc($defaultLang === 'ur' ? 'rtl' : 'ltr') ?>">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; script-src 'self' https://www.gstatic.com https://www.google.com https://accounts.google.com; connect-src 'self' https:; base-uri 'self'; form-action 'self'; frame-ancestors 'none';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= Http::esc($pageTitle) ?></title>
  <meta name="csrf-token" content="<?= Http::esc(SessionService::csrfToken()) ?>" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="<?= Http::esc(Http::assetUrl('/assets/css/admin.css')) ?>" />
</head>
<body data-page="admin" class="wp-body">
  <!-- Top Admin Bar (#1d2327) -->
  <header class="wp-topbar">
    <div class="wp-topbar-left">
      <button type="button" id="wpSidebarToggle" class="wp-icon-btn" aria-label="Toggle sidebar" aria-expanded="true" title="Toggle navigation">
        <?= adminSvgIcon('menu') ?>
      </button>
      <a href="/dashboard" class="wp-brand" title="Back to student portal">
        <span class="wp-brand-mark"><?= adminSvgIcon('brand') ?></span>
        <span class="wp-brand-text">AbhyasOS</span>
      </a>
      <div class="wp-dropdown" id="wpNewMenu" hidden>
        <button type="button" id="wpNewBtn" class="wp-bar-btn" aria-haspopup="true" aria-expanded="false" title="Quick actions">
          <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?>
          <span id="wpNewBtnLabel">New</span>
          <?= adminSvgIcon('chevron-down', 'wp-svg wp-svg-xs') ?>
        </button>
        <div class="wp-dropdown-list" id="wpNewList" hidden role="menu">
          <button type="button" data-quick-jump="chapters" role="menuitem">
            <?= adminSvgIcon('chapters', 'wp-svg wp-svg-sm') ?>
            <span data-i18n="quick_chapters">Edit Chapter Notes</span>
          </button>
          <button type="button" data-quick-jump="mcqs" role="menuitem">
            <?= adminSvgIcon('mcqs', 'wp-svg wp-svg-sm') ?>
            <span data-i18n="quick_mcqs">Tag MCQ Bank</span>
          </button>
          <button type="button" data-quick-jump="feeds" role="menuitem">
            <?= adminSvgIcon('feeds', 'wp-svg wp-svg-sm') ?>
            <span data-i18n="quick_feeds">Publish Notice</span>
          </button>
          <button type="button" data-quick-jump="teams" role="menuitem">
            <?= adminSvgIcon('teams', 'wp-svg wp-svg-sm') ?>
            <span data-i18n="quick_teams">New Team Test</span>
          </button>
        </div>
      </div>
    </div>
    <div class="wp-topbar-right">
      <button type="button" id="wpCmdPaletteToggle" class="wp-bar-btn" aria-label="Command palette (Ctrl+K / Cmd+K)" title="Command palette (Ctrl+K / Cmd+K)">
        <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
      </button>
      <span id="wpHealthBadge" class="wp-bar-meta wp-hide-mobile">
        <?= adminSvgIcon('check-circle', 'wp-svg wp-svg-sm') ?>
        <span id="wpHealthLabel">Ready</span>
      </span>
      <span id="wpRoleBadge" class="wp-role-chip" hidden>Role</span>
      <div class="wp-dropdown" id="wpRefreshMenu">
        <button type="button" id="wpRefreshBtn" class="wp-icon-btn" aria-label="Refresh Menu" aria-haspopup="menu" aria-expanded="false" title="Refresh Menu">
          <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?>
        </button>
        <div class="wp-dropdown-list wp-dropdown-list-right" id="wpRefreshList" hidden role="menu">
          <button type="button" id="wpRefreshActive" role="menuitem">
            <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?>
            <span>Refresh Active Tab</span>
          </button>
          <button type="button" id="wpRefreshDashboard" role="menuitem">
            <?= adminSvgIcon('dashboard', 'wp-svg wp-svg-sm') ?>
            <span>Reload Dashboard Stats</span>
          </button>
          <button type="button" id="wpRefreshAlerts" role="menuitem">
            <?= adminSvgIcon('feeds', 'wp-svg wp-svg-sm') ?>
            <span>Sync Alerts &amp; Counts</span>
          </button>
        </div>
      </div>
      <div class="wp-lang-switch" role="group" aria-label="Admin language">
        <label for="wpAdminLangSelect" class="wp-bar-meta wp-hide-mobile">Language</label>
        <select id="wpAdminLangSelect" class="wp-select" aria-label="Admin language">
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="ur">اردو</option>
        </select>
      </div>
      <button type="button" id="wpAuthBtn" class="wp-bar-btn wp-auth-icon-btn" aria-label="Sign In or Logout" title="Sign In / Logout">
        <?= adminSvgIcon('logout', 'wp-svg wp-svg-sm') ?>
        <span id="wpAuthBtnLabel">Sign In</span>
      </button>
      <div class="wp-dropdown" id="wpAlertsMenu">
        <button type="button" id="wpAlertsBtn" class="wp-icon-btn wp-alerts-btn" aria-label="Notifications, Bugs and Reports" aria-haspopup="menu" aria-expanded="false" title="Notifications, Bugs &amp; Reports">
          <?= adminSvgIcon('feeds', 'wp-svg wp-svg-sm') ?>
          <span id="wpAlertsBadge" class="wp-alert-badge" hidden>0</span>
        </button>
        <div class="wp-dropdown-list wp-dropdown-list-right" id="wpAlertsList" hidden role="menu">
          <button type="button" data-alert-jump="feeds" role="menuitem" class="wp-dd-row">
            <span class="wp-dd-label"><?= adminSvgIcon('feeds', 'wp-svg wp-svg-sm') ?><span>Notifications</span></span>
            <span class="wp-dd-count" id="wpAlertCountNotifs">0</span>
          </button>
          <button type="button" data-alert-jump="reports" role="menuitem" class="wp-dd-row">
            <span class="wp-dd-label"><?= adminSvgIcon('tools', 'wp-svg wp-svg-sm') ?><span>Bug Reports</span></span>
            <span class="wp-dd-count" id="wpAlertCountBugs">0</span>
          </button>
          <button type="button" data-alert-jump="reports" role="menuitem" class="wp-dd-row">
            <span class="wp-dd-label"><?= adminSvgIcon('reports', 'wp-svg wp-svg-sm') ?><span>Flagged Reports</span></span>
            <span class="wp-dd-count" id="wpAlertCountReports">0</span>
          </button>
        </div>
      </div>
    </div>
  </header>

  <!-- Mobile Sidebar Backdrop -->
  <div id="wpSidebarBackdrop" class="wp-sidebar-backdrop" hidden></div>

  <!-- Toast Notification Stack -->
  <div id="wpToastRegion" class="wp-toast-region" aria-live="polite" aria-atomic="true"></div>

  <div class="wp-shell">
    <!-- Collapsible Left Sidebar (#1d2327 / #2c3338) -->
    <aside id="wpSidebar" class="wp-sidebar" aria-label="Admin navigation">
      <nav class="wp-menu">
        <?php $prevGroup = ''; foreach ($menuItems as $m): ?>
          <?php if ($m['group'] !== $prevGroup): $prevGroup = $m['group']; ?>
            <div class="wp-menu-group" data-i18n-group="<?= Http::esc($prevGroup) ?>" hidden><?= Http::esc($prevGroup) ?></div>
          <?php endif; ?>
          <button
            type="button"
            class="wp-menu-item<?= $m['id'] === 'dashboard' ? ' is-active' : '' ?>"
            data-wp-nav="<?= Http::esc($m['id']) ?>"
            data-wp-group="<?= Http::esc($m['group']) ?>"
            title="<?= Http::esc($m['label']) ?>"
            hidden
          >
            <span class="wp-menu-icon"><?= adminSvgIcon($m['id']) ?></span>
            <span class="wp-menu-label"><?= Http::esc($m['label']) ?></span>
          </button>
        <?php endforeach; ?>
      </nav>
      <div class="wp-sidebar-foot">
        <a href="/dashboard" class="wp-menu-item" title="Visit Portal">
          <span class="wp-menu-icon"><?= adminSvgIcon('external') ?></span>
          <span class="wp-menu-label" id="wpVisitPortalLabel">Visit Portal</span>
        </a>
      </div>
    </aside>

    <!-- Main wp-admin Workspace -->
    <main class="wp-main">
      <div class="wp-page-head">
        <div>
          <div class="wp-breadcrumb"><span id="wpBreadcrumbPrefix">Admin /</span> <span id="wpBreadcrumbLeaf">Dashboard</span></div>
          <h1 id="wpSectionTitle">Dashboard</h1>
        </div>
        <div id="wpPageActions" class="wp-page-actions"></div>
        <p id="wpStatus" class="wp-sr-only" role="status" aria-live="polite"></p>
      </div>

      <!-- Inline Login / First-Run Super Admin Claim Card -->
      <section id="wpAuthGate" class="card wp-gate" hidden>
        <div id="wpSetupWrap" hidden>
          <div class="wp-gate-head">
            <span class="wp-gate-icon"><?= adminSvgIcon('shield') ?></span>
            <div>
              <h2 data-i18n="auth_setup_title">First-Run Super Admin Setup</h2>
              <p class="wp-muted" data-i18n="auth_setup_desc">No Super Admin exists yet. Create the owner account to lock this setup form.</p>
            </div>
          </div>
          <form id="wpSetupForm" class="wp-stack" method="post" action="/api/auth/claim-admin">
          <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
            <label class="wp-field"><span data-i18n="auth_full_name">Full Name</span><input type="text" name="name" required maxlength="120" placeholder="Administrator" /></label>
            <label class="wp-field"><span data-i18n="auth_email">Email Address</span><input type="email" name="email" required maxlength="190" placeholder="admin@abhyasos.in" /></label>
            <label class="wp-field"><span data-i18n="auth_password">Password (min 10 characters)</span><input type="password" name="password" required minlength="10" autocomplete="new-password" /></label>
            <label class="wp-field" id="wpSetupTokenWrap" hidden><span data-i18n="auth_setup_token">Setup Token</span><input type="password" name="setupToken" /></label>
            <button type="submit" class="wp-btn wp-btn-primary wp-btn-block" data-i18n="auth_claim">Claim Super Admin</button>
          </form>
        </div>
        <div id="wpLoginWrap">
          <div class="wp-gate-head">
            <span class="wp-gate-icon"><?= adminSvgIcon('brand') ?></span>
            <div>
              <h2 data-i18n="auth_signin_title">Sign in to AbhyasOS Admin</h2>
              <p class="wp-muted" data-i18n="auth_signin_desc">Use any authorized staff account to access content, exams, users, and settings.</p>
            </div>
          </div>
          <form id="wpLoginForm" class="wp-stack" method="post" action="/api/auth/login">
          <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
            <label class="wp-field"><span data-i18n="auth_login_email">Email Address</span><input type="email" name="email" required autocomplete="username" placeholder="you@abhyasos.in" /></label>
            <label class="wp-field"><span data-i18n="auth_login_password">Password</span><input type="password" name="password" required autocomplete="current-password" placeholder="Enter your password" /></label>
            <button type="submit" class="wp-btn wp-btn-primary wp-btn-block" data-i18n="auth_login_btn">Log In</button>
          </form>
        </div>
      </section>

      <!-- 1. Dashboard ("At a Glance") -->
      <section class="wp-panel" data-wp-panel="dashboard" hidden>
        <div id="wpGlanceGrid" class="wp-kpi-grid"></div>
        <div class="wp-grid-2">
          <!-- Reorderable dashboard panels container (persisted in sessionStorage per admin) -->
          <div id="wpDashboardPanels" class="wp-stack" data-wp-dashboard-panels>
            <div class="card wp-stack wp-dash-panel" data-wp-dash-panel="quick-notice">
              <div class="wp-card-head">
                <div>
                  <h2 data-i18n="dashboard_quick_notice">Quick Notice</h2>
                  <p class="wp-muted" data-i18n="dashboard_quick_notice_desc">Publish an official BSEB, NEET, or JEE update straight to student feeds.</p>
                </div>
                <span class="wp-badge wp-badge-neutral wp-dash-order-badge" title="Panel order">1</span>
              </div>
              <form id="wpQuickNoticeForm" class="wp-stack" method="post" action="/api/admin/feeds/update">
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
                <label class="wp-field"><span data-i18n="dashboard_notice_title">Notice Title</span><input type="text" name="titleEn" required maxlength="300" placeholder="BSEB / NEET / JEE Update" /></label>
                <div class="wp-grid-2">
                  <label class="wp-field"><span data-i18n="dashboard_category">Category</span><input type="text" name="category" value="Official Update" /></label>
                  <label class="wp-field"><span data-i18n="dashboard_circular_no">Circular No</span><input type="text" name="circularNo" placeholder="PR-420/2026" /></label>
                </div>
                <label class="wp-field"><span data-i18n="dashboard_official_url">Official URL</span><input type="url" name="url" placeholder="https://biharboardonline.bihar.gov.in/" /></label>
                <label class="wp-field"><span data-i18n="dashboard_summary">Summary</span><textarea name="summaryEn" rows="3" placeholder="Concise notice summary..."></textarea></label>
                <div class="wp-row-end">
                  <button type="submit" class="wp-btn wp-btn-primary" data-i18n="dashboard_publish_notice" title="Publish notice (Ctrl+S / Cmd+S)">
                    <?= adminSvgIcon('feeds', 'wp-svg wp-svg-sm') ?>
                    <span>Publish Notice</span>
                  </button>
                </div>
              </form>
            </div>
            <div class="card wp-stack wp-dash-panel" data-wp-dash-panel="recent-activity">
              <div class="wp-card-head">
                <div>
                  <h2 data-i18n="dashboard_recent_activity">Recent Activity</h2>
                  <p class="wp-muted" data-i18n="dashboard_recent_activity_desc">Admin, CMS, and moderation actions.</p>
                </div>
                <span class="wp-badge wp-badge-neutral wp-dash-order-badge" title="Panel order">2</span>
              </div>
              <div id="wpRecentActivity" class="wp-feed-list"></div>
              <div class="wp-row-end">
                <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-quick-jump="tools" data-i18n="dashboard_audit_logs">Audit Logs</button>
              </div>
            </div>
            <div class="card wp-stack wp-dash-panel" data-wp-dash-panel="pending-reports">
              <div class="wp-card-head">
                <div>
                  <h2 data-i18n="dashboard_pending_reports">Pending Reports</h2>
                  <p class="wp-muted" data-i18n="dashboard_pending_reports_desc">Flagged questions &amp; mistakes awaiting moderation.</p>
                </div>
                <span class="wp-badge wp-badge-warn wp-dash-pending-count" id="wpPendingCount" title="Pending reports">0</span>
                <span class="wp-badge wp-badge-neutral wp-dash-order-badge" title="Panel order">3</span>
              </div>
              <div id="wpPendingReports" class="wp-feed-list"></div>
              <div class="wp-row-end">
                <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-quick-jump="reports" data-i18n="dashboard_review_all">Review All</button>
              </div>
            </div>
          </div>
          <div class="wp-stack">
            <div class="card wp-stack">
              <div class="wp-card-head">
                <div>
                  <h2>7-Day Quiz Activity</h2>
                  <p class="wp-muted">Submitted tests &amp; daily accuracy trend across students.</p>
                </div>
                <span class="wp-badge wp-badge-neutral" id="wpTrendTotalBadge">0 tests</span>
              </div>
              <div id="wpQuizTrendChart" class="wp-chart-box" aria-label="7-Day Quiz Activity Chart"></div>
            </div>
            <div class="card wp-stack">
              <div class="wp-card-head">
                <div>
                  <h2>Users by Role</h2>
                  <p class="wp-muted">Active accounts distribution &amp; quick RBAC access.</p>
                </div>
                <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-quick-jump="users">Manage Users</button>
              </div>
              <div id="wpRoleBreakdown" class="wp-role-bars"></div>
            </div>
            <div class="card wp-stack">
              <div class="wp-card-head">
                <div>
                  <h2>Live Student Activity</h2>
                  <p class="wp-muted">Latest CBT test submissions &amp; community doubts.</p>
                </div>
              </div>
              <div id="wpStudentActivity" class="wp-feed-list"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- 8.5 Feedback & Notices - My Reports -->
      <section class="wp-panel" data-wp-panel="my-reports" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="reports_my_title">My Reports</h2>
              <p class="wp-muted" data-i18n="reports_my_desc">View the status of reports you have submitted.</p>
            </div>
          </div>
          <div class="wp-card-body">
            <div class="wp-seg" id="wpMyReportsSeg" role="group" aria-label="Filter my reports" style="margin-bottom:12px;">
              <button type="button" class="wp-seg-btn is-active" data-report-st="all">All</button>
              <button type="button" class="wp-seg-btn" data-report-st="pending">Pending</button>
              <button type="button" class="wp-seg-btn" data-report-st="resolved">Resolved</button>
            </div>
            <div id="wpMyReportsBox" class="wp-feed-list"></div>
          </div>
        </div>
      </section>

      <!-- Submit Report -->
      <section class="wp-panel" data-wp-panel="report-submission" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="reports_submit_title">Report Content or Question</h2>
              <p class="wp-muted" data-i18n="reports_submit_desc">Help us improve by reporting issues with chapters, MCQs, or other content.</p>
            </div>
          </div>
          <div class="wp-card-body">
            <form id="wpReportModalForm" class="wp-stack" method="post" action="/api/reports/submit">
            <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <div class="wp-grid-2">
                <label class="wp-field">
                  <span>Target Type</span>
                  <select name="targetType" class="wp-select">
                    <option value="mcq">MCQ</option>
                    <option value="chapter">Chapter</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label class="wp-field">
                  <span>Subject</span>
                  <select name="subjectId" class="wp-select">
                    <option value="physics">Physics</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="biology">Biology</option>
                    <option value="mathematics">Mathematics</option>
                  </select>
                </label>
              </div>
              <div class="wp-grid-2">
                <label class="wp-field">
                  <span>Chapter</span>
                  <input type="number" name="chapterId" min="1" placeholder="Chapter #">
                </label>
                <label class="wp-field">
                  <span>Item Reference (MCQ ID)</span>
                  <input type="text" name="itemRef" placeholder="MCQ ID or chapter reference">
                </label>
              </div>
              <label class="wp-field">
                <span>Reason (required)</span>
                <input type="text" name="reason" placeholder="e.g. incorrect answer, broken link, typo" required maxlength="80">
              </label>
              <label class="wp-field">
                <span>Description (optional)</span>
                <textarea name="message" rows="3" placeholder="Describe the issue in detail..." required minlength="5"></textarea>
              </label>
              <div class="wp-row-end">
                <button type="submit" class="wp-btn wp-btn-primary" data-i18n="reports_submit_btn">Submit Report</button>
                <button type="button" id="wpReportCancelBtn" class="wp-btn wp-btn-ghost" data-i18n="reports_cancel_btn">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <!-- 2. Chapters & Notes CMS -->
      <section class="wp-panel" data-wp-panel="chapters" hidden>
        <div class="card wp-selector-bar">
          <div class="wp-selector-grid">
            <label class="wp-field">
              <span data-i18n="cms_class">Class</span>
              <select id="cmsClass">
                <?php foreach ($classOptions as $val => $lbl): ?>
                  <option value="<?= Http::esc($val) ?>"><?= Http::esc($lbl) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_subject">Subject</span>
              <select id="cmsSubject">
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
                <option value="biology">Biology</option>
                <option value="mathematics">Mathematics</option>
              </select>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_find_chapter">Find Chapter</span>
              <div class="wp-input-icon">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="cmsChapterSearch" placeholder="Search chapter name or #..." />
              </div>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_chapter">Chapter</span>
              <select id="cmsChapterSelect"><option value="1">Chapter 1</option></select>
            </label>
          </div>
          <input type="hidden" id="cmsChapterId" value="1" />
          <div class="wp-selector-actions">
            <span id="cmsChapterMeta" class="wp-muted"></span>
            <button type="button" id="cmsLoadBtn" class="wp-btn wp-btn-primary" data-i18n="cms_load_chapter">
              <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?>
              <span>Load Chapter</span>
            </button>
          </div>
        </div>

        <form id="cmsSaveForm" class="card wp-stack" method="post" action="/api/admin/content/chapter-notes">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <div class="wp-editor-meta">
            <label class="wp-field"><span data-i18n="cms_title_en">Title (English)</span><input type="text" name="titleEnglish" id="cmsTitleEn" placeholder="Electric Charges and Fields" /></label>
            <label class="wp-field"><span data-i18n="cms_title_hi">Title (Hindi)</span><input type="text" name="titleHindi" id="cmsTitleHi" placeholder="विद्युत आवेश तथा क्षेत्र" /></label>
            <label class="wp-field">
              <span data-i18n="cms_publish_status">Publish Status</span>
              <select name="status" id="cmsStatus">
                <option value="draft" data-i18n="cms_status_draft">Draft</option>
                <option value="in-review" data-i18n="cms_status_in_review">In Review</option>
                <option value="approved" data-i18n="cms_status_approved">Approved</option>
                <option value="published" data-i18n="cms_status_published">Published</option>
                <option value="scheduled" data-i18n="cms_status_scheduled">Scheduled</option>
                <option value="archived" data-i18n="cms_status_archived">Archived</option>
                <option value="trash" data-i18n="cms_status_trash">Trash</option>
              </select>
            </label>
            <label class="wp-field" id="cmsPublishAtField" style="display:none;">
              <span data-i18n="cms_publish_at">Publish At</span>
              <input type="datetime-local" name="publishAt" id="cmsPublishAt" />
            </label>
            <label class="wp-field" id="cmsReviewSection" style="display:none; margin-top:12px; padding-top:12px; border-top:1px solid #e2e8f0;">
              <span data-i18n="cms_review_title">Review Workflow</span>
              <span id="cmsReviewerInfo" class="wp-muted wp-tabular" style="display:block; margin-bottom:8px;"></span>
              <div class="wp-grid-2">
                <label class="wp-field"><span data-i18n="cms_reviewer_id">Reviewer ID</span><input type="text" id="cmsReviewerId" placeholder="e.g. mentor_01" /></label>
                <label class="wp-field"><span data-i18n="cms_reviewer_name">Reviewer Name</span><input type="text" id="cmsReviewerName" placeholder="e.g. Mr. Sharma" /></label>
              </div>
              <label class="wp-field"><span data-i18n="cms_review_comment">Review Comment</span><textarea id="cmsReviewComment" rows="2" placeholder="Feedback for the author..."></textarea></label>
              <label class="wp-field"><span data-i18n="cms_review_change_summary">Change Summary</span><input type="text" id="cmsChangeSummary" placeholder="What changed and why..." /></label>
            </label>
          </div>
          <label class="wp-field"><span data-i18n="cms_overview">Chapter Overview</span><textarea name="overview" id="cmsOverview" rows="2" placeholder="Short summary shown at the top of the chapter notes..."></textarea></label>

          <div class="wp-editor-head">
            <div class="wp-seg" role="tablist" aria-label="Notes language">
              <button type="button" class="wp-seg-btn is-active" data-cms-lang="hi" role="tab" aria-selected="true" data-i18n="cms_lang_hi">Primary / Hindi HTML</button>
              <button type="button" class="wp-seg-btn" data-cms-lang="en" role="tab" aria-selected="false" data-i18n="cms_lang_en">English HTML</button>
            </div>
            <div class="wp-seg" role="group" aria-label="Editor layout">
              <button type="button" class="wp-seg-btn" data-cms-view="edit" title="Editor only" data-i18n="cms_view_write">
                <?= adminSvgIcon('edit', 'wp-svg wp-svg-xs') ?><span>Write</span>
              </button>
              <button type="button" class="wp-seg-btn is-active" data-cms-view="split" title="Side-by-side preview" data-i18n="cms_view_split">
                <?= adminSvgIcon('split', 'wp-svg wp-svg-xs') ?><span>Split</span>
              </button>
              <button type="button" class="wp-seg-btn" data-cms-view="preview" title="Preview only" data-i18n="cms_view_preview">
                <?= adminSvgIcon('eye', 'wp-svg wp-svg-xs') ?><span>Preview</span>
              </button>
            </div>
          </div>

          <!-- Rich Formatting Toolbar -->
          <div class="wp-rte-toolbar" role="toolbar" aria-label="Formatting tools">
            <button type="button" class="wp-rte-btn" data-rte="bold" title="Bold (Ctrl+B)" data-i18n="cms_rte_bold"><?= adminSvgIcon('bold', 'wp-svg wp-svg-sm') ?><span>Bold</span></button>
            <button type="button" class="wp-rte-btn" data-rte="italic" title="Italic (Ctrl+I)" data-i18n="cms_rte_italic"><?= adminSvgIcon('italic', 'wp-svg wp-svg-sm') ?><span>Italic</span></button>
            <span class="wp-rte-sep" aria-hidden="true"></span>
            <button type="button" class="wp-rte-btn" data-rte="h2" title="Heading 2" data-i18n="cms_rte_h2"><span>H2</span></button>
            <button type="button" class="wp-rte-btn" data-rte="h3" title="Heading 3" data-i18n="cms_rte_h3"><span>H3</span></button>
            <span class="wp-rte-sep" aria-hidden="true"></span>
            <button type="button" class="wp-rte-btn" data-rte="formula" title="Insert formula or code block" data-i18n="cms_rte_formula"><?= adminSvgIcon('code', 'wp-svg wp-svg-sm') ?><span>Formula</span></button>
            <button type="button" class="wp-rte-btn" data-rte="callout" title="Insert key-point callout box" data-i18n="cms_rte_callout"><?= adminSvgIcon('callout', 'wp-svg wp-svg-sm') ?><span>Callout</span></button>
            <button type="button" class="wp-rte-btn" data-rte="ul" title="Bullet list" data-i18n="cms_rte_list"><?= adminSvgIcon('list', 'wp-svg wp-svg-sm') ?><span>List</span></button>
            <button type="button" class="wp-rte-btn" data-rte="table" title="Insert table" data-i18n="cms_rte_table"><?= adminSvgIcon('table', 'wp-svg wp-svg-sm') ?><span>Table</span></button>
            <button type="button" class="wp-rte-btn" data-rte="link" title="Insert link" data-i18n="cms_rte_link"><?= adminSvgIcon('link', 'wp-svg wp-svg-sm') ?><span>Link</span></button>
            <button type="button" class="wp-rte-btn" data-rte="image" title="Insert image or uploaded diagram" data-i18n="cms_rte_image"><?= adminSvgIcon('image', 'wp-svg wp-svg-sm') ?><span>Image</span></button>
            <span class="wp-rte-sep" aria-hidden="true"></span>
            <button type="button" id="cmsFormatHtmlBtn" class="wp-rte-btn" title="Format &amp; indent HTML" data-i18n="cms_rte_format_html"><?= adminSvgIcon('code', 'wp-svg wp-svg-sm') ?><span>Format HTML</span></button>
          </div>

          <div id="cmsEditorSplit" class="wp-editor-split is-split">
            <div class="wp-editor-pane">
              <div class="wp-code-wrap">
                <div id="cmsLineGutter" class="wp-code-gutter" aria-hidden="true">1</div>
                <textarea id="cmsHtml" name="fullNotesHtml" class="wp-code wp-editor-area" spellcheck="false" placeholder="Write or paste formatted chapter HTML notes here..."></textarea>
                <textarea id="cmsHtmlEn" name="fullNotesHtmlEn" class="wp-code wp-editor-area" spellcheck="false" hidden placeholder="Write English chapter HTML notes here..."></textarea>
              </div>
              <div class="wp-editor-foot">
                <span id="cmsWordCount" class="wp-muted wp-tabular">0 chars</span>
                <span class="wp-muted">Live sandboxed preview updates as you type</span>
              </div>
            </div>
            <div class="wp-preview-pane">
              <div class="wp-preview-bar">
                <div class="wp-seg" role="group" aria-label="Preview renderer">
                  <button type="button" class="wp-seg-btn is-active" data-preview-mode="katex">Math Preview</button>
                  <button type="button" class="wp-seg-btn" data-preview-mode="sandbox">Sandboxed HTML</button>
                </div>
                <button type="button" id="cmsPreviewBtn" class="wp-btn wp-btn-ghost wp-btn-sm">
                  <?= adminSvgIcon('refresh', 'wp-svg wp-svg-xs') ?><span>Refresh</span>
                </button>
              </div>
              <div id="cmsKatexPreview" class="wp-katex-preview"></div>
              <iframe id="cmsPreviewFrame" class="wp-preview" sandbox="allow-same-origin" title="Notes live preview" hidden></iframe>
            </div>
          </div>

          <div class="wp-row-end wp-sticky-save">
            <button type="button" id="cmsAutosaveBtn" class="wp-btn wp-btn-ghost wp-btn-sm" title="Autosave chapter draft">
              <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Autosave Draft</span>
            </button>
            <button type="button" id="cmsRevisionsBtn" class="wp-btn wp-btn-ghost wp-btn-sm" title="View & restore chapter revisions">
              <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Revisions</span>
            </button>
            <button type="submit" class="wp-btn wp-btn-primary" data-i18n="cms_save_notes" title="Save chapter notes (Ctrl+S / Cmd+S)">
              <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?>
              <span>Save Chapter Notes</span>
            </button>
            <button type="button" id="cmsBtnAssignReviewer" class="wp-btn wp-btn-sm" data-i18n="cms_action_assign_reviewer" title="Assign a reviewer to this chapter">
              <span>Assign Reviewer</span>
            </button>
            <button type="button" id="cmsBtnAddComment" class="wp-btn wp-btn-sm" data-i18n="cms_action_add_comment" title="Add a review comment">
              <span>Add Comment</span>
            </button>
            <button type="button" id="cmsBtnSchedulePublish" class="wp-btn wp-btn-sm" data-i18n="cms_action_schedule_publish" title="Schedule this chapter for publishing">
              <span>Schedule Publish</span>
            </button>
            <button type="button" id="cmsBtnUnpublish" class="wp-btn wp-btn-ghost wp-btn-sm" data-i18n="cms_action_unpublish" title="Unpublish this chapter">
              <span>Unpublish</span>
            </button>
          </div>
          <div id="cmsRevisionsPanel" class="card wp-stack" style="margin-top:8px;" hidden>
            <div class="wp-row">
              <strong>Chapter Revisions</strong>
              <button type="button" id="cmsRevisionsCloseBtn" class="wp-btn wp-btn-ghost wp-btn-sm">Close</button>
            </div>
            <div id="cmsRevisionsList" class="wp-feed-list"></div>
          </div>
        </form>

        <details class="card wp-details" id="cmsTaxonomyDetails">
          <summary class="wp-details-sum">
            <span data-i18n="cms_taxonomy">Topic Taxonomy Editor</span>
            <span class="wp-muted" data-i18n="cms_taxonomy_desc">Visual topic cards &amp; JSON synced bidirectionally for Notes and MCQ filtering</span>
          </summary>
          <div class="wp-stack wp-details-body">
            <div class="wp-row">
              <div class="wp-toolbar">
                <span id="cmsTaxChapterBadge" class="wp-badge wp-badge-neutral">Chapter 1</span>
                <span class="wp-muted">Edits sync live with JSON below</span>
              </div>
              <button type="button" id="cmsAddTopicBtn" class="wp-btn wp-btn-sm" data-i18n="cms_add_topic">
                <?= adminSvgIcon('plus', 'wp-svg wp-svg-xs') ?><span>Add Topic</span>
              </button>
            </div>
            <div id="cmsTaxVisual" class="wp-stack"></div>
            <details class="wp-details wp-tax-raw-wrap">
              <summary class="wp-details-sum">
                <span data-i18n="cms_raw_taxonomy">Raw Taxonomy JSON</span>
                <span class="wp-muted" data-i18n="cms_raw_taxonomy_desc">Full subject taxonomy JSON</span>
              </summary>
              <div class="wp-stack wp-details-body">
                <textarea id="cmsTaxJson" rows="10" class="wp-code"></textarea>
              </div>
            </details>
            <div class="wp-row-end">
              <button type="button" id="cmsFormatTaxBtn" class="wp-btn" data-i18n="cms_validate_format">Validate &amp; Format</button>
              <button type="button" id="cmsSaveTaxBtn" class="wp-btn wp-btn-primary" data-i18n="cms_save_taxonomy">Save Taxonomy</button>
            </div>
          </div>
        </details>
      </section>

      <!-- 3. MCQ Bank & Visual Card Editor -->
      <section class="wp-panel" data-wp-panel="mcqs" hidden>
        <div class="card wp-selector-bar">
          <div class="wp-selector-grid">
            <label class="wp-field">
              <span data-i18n="cms_class">Class</span>
              <select id="mcqClass">
                <?php foreach ($classOptions as $val => $lbl): ?>
                  <option value="<?= Http::esc($val) ?>"><?= Http::esc($lbl) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_subject">Subject</span>
              <select id="mcqSubject">
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
                <option value="biology">Biology</option>
                <option value="mathematics">Mathematics</option>
              </select>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_find_chapter">Find Chapter</span>
              <div class="wp-input-icon">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="mcqChapterSearch" placeholder="Filter chapters..." />
              </div>
            </label>
            <label class="wp-field">
              <span data-i18n="cms_chapter">Chapter</span>
              <select id="mcqChapterSelect"><option value="1">Chapter 1</option></select>
            </label>
          </div>
          <input type="hidden" id="mcqChapterId" value="1" />
          <div class="wp-selector-actions">
            <div class="wp-input-icon wp-search-grow wp-mcq-search">
              <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
              <input type="search" id="mcqSearchInput" placeholder="Search questions, options, or ID..." />
            </div>
            <div class="wp-seg" id="mcqTierFilter" role="group" aria-label="Filter by tier">
              <button type="button" class="wp-seg-btn is-active" data-tier-filter="" data-i18n="mcq_tier_all">All</button>
              <button type="button" class="wp-seg-btn" data-tier-filter="foundation" data-i18n="mcq_tier_foundation">Foundation</button>
              <button type="button" class="wp-seg-btn" data-tier-filter="board" data-i18n="mcq_tier_board">Board</button>
              <button type="button" class="wp-seg-btn" data-tier-filter="neet" data-i18n="mcq_tier_neet">NEET</button>
              <button type="button" class="wp-seg-btn" data-tier-filter="jee" data-i18n="mcq_tier_jee">JEE</button>
            </div>
            <button type="button" id="mcqLoadBtn" class="wp-btn" data-i18n="mcq_load">
              <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Load</span>
            </button>
            <button type="button" id="mcqAddBtn" class="wp-btn" data-i18n="mcq_add">
              <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?><span>Add MCQ</span>
            </button>
            <button type="button" id="mcqImportBtn" class="wp-btn" data-i18n="mcq_import">
              <?= adminSvgIcon('upload', 'wp-svg wp-svg-sm') ?><span>Import</span>
            </button>
            <button type="button" id="mcqExportCsvBtn" class="wp-btn wp-btn-outline" data-i18n="mcq_csv"><?= adminSvgIcon('download', 'wp-svg wp-svg-sm') ?><span>CSV</span></button>
            <button type="button" id="mcqExportJsonBtn" class="wp-btn wp-btn-outline" data-i18n="mcq_json"><?= adminSvgIcon('download', 'wp-svg wp-svg-sm') ?><span>JSON</span></button>
            <button type="button" id="mcqBulkSaveBtn" class="wp-btn wp-btn-primary" data-i18n="mcq_save_tags">
              <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Save Tags</span>
            </button>
            <button type="button" id="mcqSaveAllBtn" class="wp-btn wp-btn-primary" data-i18n="mcq_save_all" title="Save full chapter (Ctrl+S / Cmd+S)">
              <?= adminSvgIcon('check-circle', 'wp-svg wp-svg-sm') ?><span>Save Full Chapter</span>
            </button>
          </div>
        </div>

        <!-- Bulk Selection Action Bar -->
        <div id="mcqBulkBar" class="card wp-bulk-bar" hidden>
          <label class="wp-check">
            <input type="checkbox" id="mcqSelectPage" />
            <span id="mcqSelectedCount" class="wp-tabular">0 selected</span>
          </label>
          <div class="wp-toolbar">
            <select id="mcqBulkTopicSel"><option value="" data-i18n="mcq_bulk_topic">Apply topicId...</option></select>
            <select id="mcqBulkTierSel">
              <option value="" data-i18n="mcq_bulk_tier">Apply tier...</option>
              <option value="foundation" data-i18n="mcq_tier_foundation">Foundation</option>
              <option value="board" data-i18n="mcq_tier_board">Board</option>
              <option value="neet" data-i18n="mcq_tier_neet">NEET</option>
              <option value="jee" data-i18n="mcq_tier_jee">JEE</option>
            </select>
            <button type="button" id="mcqApplyBulkBtn" class="wp-btn wp-btn-sm" data-i18n="mcq_bulk_apply">Apply to Selected</button>
            <button type="button" id="mcqClearSelBtn" class="wp-btn wp-btn-ghost wp-btn-sm" data-i18n="mcq_bulk_clear">Clear</button>
          </div>
        </div>

        <div id="mcqCardsBox" class="wp-stack"></div>
        <div id="mcqPagination" class="wp-pagination"></div>
      </section>

      <!-- 3.5. MCQ QA Report (sub-phase 7.4) -->
      <section class="wp-panel" data-wp-panel="mcq-qa-report" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="mcq_qa_title">MCQ QA Report</h2>
              <p class="wp-muted" data-i18n="mcq_qa_desc">Answer key, explanation, difficulty, topic mapping, and duplicate detection across all chapters.</p>
            </div>
          </div>
          <div class="wp-selector-actions wp-stack" style="gap:8px; align-items:flex-start;">
            <div class="wp-input-icon wp-search-grow" style="min-width:170px; max-width:220px;">
              <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
              <input type="search" id="wpQaSubject" placeholder="Filter by subject (e.g. physics)" />
            </div>
            <div class="wp-input-icon wp-search-grow" style="min-width:130px; max-width:180px;">
              <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
              <input type="search" id="wpQaClass" placeholder="Filter by class (e.g. class12)" />
            </div>
            <div class="wp-seg" id="wpQaIssueSeg" role="group" aria-label="QA issue filter">
              <button type="button" class="wp-seg-btn is-active" data-qa-issue="" data-i18n="content_checks_severity_all">All</button>
              <button type="button" class="wp-seg-btn" data-qa-issue="missing_answer_key" data-i18n="mcq_qa_missing_answer_key">Missing answer key</button>
              <button type="button" class="wp-seg-btn" data-qa-issue="missing_explanation" data-i18n="mcq_qa_missing_explanation">Missing explanation</button>
              <button type="button" class="wp-seg-btn" data-qa-issue="missing_difficulty" data-i18n="mcq_qa_missing_difficulty">Missing difficulty</button>
              <button type="button" class="wp-seg-btn" data-qa-issue="missing_topic" data-i18n="mcq_qa_missing_topic">Missing topic</button>
              <button type="button" class="wp-seg-btn" data-qa-issue="duplicate_question" data-i18n="mcq_qa_duplicate">Duplicate question</button>
            </div>
            <button type="button" id="wpQaRunBtn" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="mcq_qa_run">
              <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Run QA Report</span>
            </button>
          </div>
          <div id="wpQaSummary" class="wp-grid-4 wp-stack"></div>
          <div id="wpQaBox" class="wp-stack"></div>
        </div>
      </section>

      <!-- 4. Media & Ebooks Manager -->
      <section class="wp-panel" data-wp-panel="media" hidden>
        <div class="wp-grid-2">
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="media_upload_title">Upload Media or Diagram</h2>
                <p class="wp-muted" data-i18n="media_upload_desc">Allowed: PDF, PNG, JPG, JPEG, WEBP up to 5 MB.</p>
              </div>
            </div>
            <form id="mediaUploadForm" class="wp-stack" enctype="multipart/form-data" method="post" action="/api/admin/media/upload">
            <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <label class="wp-dropzone" for="mediaFileInput">
                <?= adminSvgIcon('upload') ?>
                <strong data-i18n="media_choose_file">Choose a PDF or image file</strong>
                <span id="mediaFileName" class="wp-muted" data-i18n="media_no_file">No file selected</span>
                <input type="file" id="mediaFileInput" name="media[]" accept=".pdf,.png,.jpg,.jpeg,.webp" multiple required />
              </label>
              <div id="mediaFilePreview" class="wp-media-preview"></div>
              <div id="mediaUploadProgressWrap" hidden>
                <progress id="mediaUploadProgress" value="0" max="100" style="width:100%;height:8px;"></progress>
                <span id="mediaUploadProgressText" class="wp-muted wp-tabular" style="font-size:12px;">0%</span>
              </div>
              <div class="wp-row-end">
                <button type="submit" id="mediaUploadSubmitBtn" class="wp-btn wp-btn-primary wp-btn-sm">
                  <?= adminSvgIcon('upload', 'wp-svg wp-svg-xs') ?><span>Upload Files</span>
                </button>
              </div>
            </form>
            <div class="wp-divider"></div>
            <div class="wp-card-head">
              <h3 data-i18n="media_uploaded_assets">Uploaded Assets</h3>
              <div class="wp-toolbar">
                <span id="mediaAssetsSummary" class="wp-badge wp-badge-neutral wp-tabular"></span>
                <div class="wp-seg" id="mediaViewToggle" role="group" aria-label="Media view mode">
                  <button type="button" class="wp-seg-btn is-active" data-media-view="list">List</button>
                  <button type="button" class="wp-seg-btn" data-media-view="grid">Grid</button>
                </div>
              </div>
            </div>
            <div class="wp-toolbar wp-media-toolbar">
              <div class="wp-input-icon wp-search-grow wp-input-clearable">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="mediaFileSearch" placeholder="Search files, folders, or extensions..." data-i18n-placeholder="media_search_placeholder" />
                <button type="button" id="mediaFileSearchClear" class="wp-input-clear" aria-label="Clear search" hidden><?= adminSvgIcon('x', 'wp-svg wp-svg-xs') ?></button>
              </div>
              <select id="mediaFolderFilter" aria-label="Filter folder">
                <option value="">All folders</option>
              </select>
            </div>
            <div id="mediaBulkBar" class="wp-toolbar" hidden>
              <span id="mediaSelectedCount" class="wp-muted wp-tabular">0 selected</span>
              <select id="mediaBulkStatusSel" aria-label="Target status">
                <option value="published">published</option>
                <option value="archived">archived</option>
                <option value="trash">trash</option>
              </select>
              <button type="button" id="mediaBulkMoveBtn" class="wp-btn wp-btn-sm">Move Selected</button>
              <button type="button" id="mediaBulkClearBtn" class="wp-btn wp-btn-ghost wp-btn-sm">Clear</button>
            </div>
            <div id="mediaFilesList" class="wp-feed-list"></div>
            <div id="mediaPagination" class="wp-pagination"></div>
          </div>
          <div class="card wp-stack">
            <details class="wp-details" id="ebookFormDetails" open>
              <summary class="wp-details-sum">
                <div>
                  <h2 data-i18n="media_ebook_title">Official Ebook Entry</h2>
                  <p class="wp-muted" data-i18n="media_ebook_desc">Add or update a textbook chapter link in official_ebooks.json.</p>
                </div>
                <span class="wp-summary-toggle" aria-hidden="true"><?= adminSvgIcon('chevron-down', 'wp-svg wp-svg-xs') ?></span>
              </summary>
              <div class="wp-details-body">
                <form id="ebookSaveForm" class="wp-stack" method="post" action="/api/admin/media/ebook">
                <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
                  <div class="wp-grid-2">
                <label class="wp-field">
                  <span data-i18n="cms_subject">Subject</span>
                  <select name="subjectId" id="ebookSubjectSelect" required>
                    <option value="physics">physics</option>
                    <option value="chemistry">chemistry</option>
                    <option value="biology">biology</option>
                    <option value="mathematics">mathematics</option>
                  </select>
                </label>
                <label class="wp-field"><span data-i18n="media_chapter_no">Chapter #</span><input type="number" name="ch" value="1" min="1" required /></label>
              </div>
              <div class="wp-grid-2">
                <label class="wp-field"><span data-i18n="cms_title_en">Title (English)</span><input type="text" name="titleEn" required placeholder="Electric Charges and Fields" /></label>
                <label class="wp-field"><span data-i18n="cms_title_hi">Title (Hindi)</span><input type="text" name="titleHi" placeholder="विद्युत आवेश तथा क्षेत्र" /></label>
              </div>
              <label class="wp-field"><span data-i18n="media_url_en">English PDF URL</span><input type="text" name="urlEn" placeholder="https://ncert.nic.in/..." /></label>
              <label class="wp-field"><span data-i18n="media_url_hi">Hindi PDF URL</span><input type="text" name="urlHi" placeholder="https://ncert.nic.in/..." /></label>
              <div class="wp-row-end">
                <button type="submit" class="wp-btn wp-btn-primary" data-i18n="media_save_ebook">Save Ebook Entry</button>
              </div>
            </form>
            <div class="wp-divider"></div>
            <h3 data-i18n="media_ebook_chapters">Official Ebook Chapters</h3>
            <div id="ebooksList" class="wp-feed-list"></div>
              </div>
            </details>
          </div>
        </div>
      </section>

      <!-- 5. Feeds & Notices -->
      <section class="wp-panel" data-wp-panel="feeds" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="feeds_title">Published Notices</h2>
              <p class="wp-muted" data-i18n="feeds_desc">Official announcements synced to bseb_2027_notices.json.</p>
            </div>
            <div class="wp-toolbar">
              <div class="wp-input-icon wp-search-grow">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="wpNoticeSearch" placeholder="Search notices by title, category, or circular..." />
              </div>
              <button type="button" class="wp-btn wp-btn-primary" data-quick-jump="dashboard" data-i18n="feeds_new">
                <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?><span>New Notice</span>
              </button>
            </div>
          </div>
          <div id="noticeBulkBar" class="wp-toolbar" hidden>
            <span id="noticeSelectedCount" class="wp-muted wp-tabular">0 selected</span>
            <input type="text" id="noticeBulkTopics" placeholder="topicIds (comma-separated)" style="max-width:210px;" />
            <select id="noticeBulkTier" aria-label="Notice tier">
              <option value="foundation">Foundation</option>
              <option value="board" selected>Board</option>
              <option value="neet">NEET</option>
              <option value="jee">JEE</option>
            </select>
            <button type="button" id="noticeBulkTagBtn" class="wp-btn wp-btn-sm">Bulk Tag</button>
            <button type="button" id="noticeBulkClearBtn" class="wp-btn wp-btn-ghost wp-btn-sm">Clear</button>
          </div>
          <div id="wpNoticesList" class="wp-feed-list"></div>
        </div>
      </section>

      <!-- 6. Teams & Batches -->
      <section class="wp-panel" data-wp-panel="teams" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="teams_title">Active Teams &amp; Batches</h2>
              <p class="wp-muted" data-i18n="teams_desc">Group test cohorts and invite codes across classes.</p>
            </div>
            <div class="wp-toolbar">
              <button type="button" id="wpOpenCreateTeamBtn" class="wp-btn wp-btn-primary" data-i18n="teams_new">
                <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?><span>New Team / Batch</span>
              </button>
              <a href="/team" class="wp-btn" data-i18n="teams_hub">
                <?= adminSvgIcon('external', 'wp-svg wp-svg-sm') ?><span>Team Hub</span>
              </a>
            </div>
          </div>
          <div id="wpTeamsTable"></div>
        </div>
      </section>

      <!-- 7. Users & Custom Role Builder -->
      <section class="wp-panel" data-wp-panel="users" hidden>
        <div class="card wp-stack">
          <div class="wp-users-toolbar">
            <div class="wp-input-icon wp-search-grow">
              <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
              <input type="search" id="wpUserSearch" placeholder="Search users by name or email..." />
            </div>
            <div class="wp-seg" id="wpUserStatusSeg" role="group" aria-label="Filter by status">
              <button type="button" class="wp-seg-btn is-active" data-user-status="" data-i18n="users_all_roles">All</button>
              <button type="button" class="wp-seg-btn" data-user-status="0" data-i18n="users_status_active">Active</button>
              <button type="button" class="wp-seg-btn" data-user-status="1" data-i18n="users_status_suspended">Suspended</button>
            </div>
            <button type="button" id="wpUserFilterBtn" class="wp-btn" data-i18n="reports_refresh">
              <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Refresh</span>
            </button>
            <button type="button" id="wpOpenDemoUserBtn" class="wp-btn">
              <span>🎭 Demo Account</span>
            </button>
            <button type="button" id="wpOpenCreateUserBtn" class="wp-btn wp-btn-primary" data-i18n="users_add_user">
              <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?><span>Add User</span>
            </button>
          </div>
          <div id="wpRoleFilterPills" class="wp-pill-bar" role="group" aria-label="Filter by role"></div>
          <div id="wpUsersTable"></div>
          <div id="wpUsersPagination" class="wp-pagination"></div>
        </div>

        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="users_matrix_title">Roles &amp; Capabilities Matrix</h2>
              <p class="wp-muted" data-i18n="users_matrix_desc">Manage built-in permissions and create or clone custom staff roles.</p>
            </div>
            <button type="button" id="wpOpenCreateRoleBtn" class="wp-btn wp-btn-primary" data-i18n="users_new_role">
              <?= adminSvgIcon('plus', 'wp-svg wp-svg-sm') ?><span>New Custom Role</span>
            </button>
          </div>
          <div id="wpRolesMatrix"></div>
        </div>
      </section>

      <!-- 9.2 Access Reviews -->
      <section class="wp-panel" data-wp-panel="access-reviews" hidden>
        <div class="wp-grid-2">
          <!-- Least-privilege presets -->
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="access_presets_title">Least-Privilege Role Presets</h2>
                <p class="wp-muted" data-i18n="access_presets_desc">Apply a minimal capability template to a staff user. Presets: Read-Only Auditor, Content Editor Only, Helpdesk.</p>
              </div>
            </div>
            <div id="wpPresetsList" class="wp-feed-list"></div>
            <div class="wp-toolbar wp-stack">
              <div class="wp-input-icon wp-search-grow" style="max-width:260px;">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="wpApplyPresetUser" placeholder="Select or type a user id/email..." />
              </div>
              <div class="wp-row-start" style="gap:8px;">
                <button type="button" id="wpBtnApplyPreset" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="access_apply_preset">Apply Preset to User</button>
              </div>
              <p id="wpPresetHint" class="wp-muted" style="margin-top:8px;">Pick a preset below, then enter the target staff user id/email and apply.</p>
            </div>
          </div>

          <!-- Role grants & temporary expiry -->
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="access_grants_title">Role Grants &amp; Temporary Expiry</h2>
                <p class="wp-muted" data-i18n="access_grants_desc">Staff role grants with optional expiry. Expired grants lose admin capabilities on the next auth check.</p>
              </div>
            </div>
            <div id="wpGrantsList" class="wp-feed-list"></div>
            <div class="wp-toolbar wp-stack">
              <div class="wp-input-icon wp-search-grow" style="max-width:220px;">
                <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
                <input type="search" id="wpExpiryUserId" placeholder="User id" />
              </div>
              <div class="wp-input-icon wp-search-grow" style="max-width:200px;">
                <input type="text" id="wpExpiryDate" placeholder="Expiry (YYYY-MM-DD HH:MM)" />
              </div>
              <div class="wp-row-start" style="gap:8px;">
                <button type="button" id="wpBtnSetExpiry" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="access_set_expiry">Set Expiry</button>
                <button type="button" id="wpBtnClearExpiry" class="wp-btn wp-btn-sm wp-btn-ghost" data-i18n="access_clear_expiry">Clear Expiry</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Access review cycles -->
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="access_reviews_title">Periodic Access Reviews</h2>
              <p class="wp-muted" data-i18n="access_reviews_desc">Launch a review cycle listing all staff users. Reviewers confirm, downgrade, or revoke each grant; decisions are recorded with start/end dates.</p>
            </div>
            <div class="wp-toolbar">
              <button type="button" id="wpBtnNewReview" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="access_new_review">New Access Review</button>
              <button type="button" id="wpBtnRefreshReviews" class="wp-btn wp-btn-sm wp-btn-ghost" data-i18n="reports_refresh">Refresh</button>
            </div>
          </div>
          <div id="wpReviewsList" class="wp-feed-list"></div>
          <div id="wpReviewDecisionsBox" class="wp-stack" style="margin-top:12px;"></div>
        </div>
      </section>

      <!-- 7.6 Better Search -->
      <section class="wp-panel" data-wp-panel="search" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="search_title">Search</h2>
              <p class="wp-muted" data-i18n="search_desc">Search chapters, MCQs, notices and users with filters and typo tolerance</p>
            </div>
          </div>
          <div class="wp-toolbar wp-search-toolbar">
            <div class="wp-input-icon wp-search-grow">
              <?= adminSvgIcon("search", "wp-svg wp-svg-sm") ?>
              <input type="search" id="wpSearchInput" placeholder="Search chapters, topics, notices &amp; ebooks" data-i18n-placeholder="search_placeholder" />
            </div>
            <div class="wp-seg" id="wpSearchFilterSeg" role="group" aria-label="Filter by type">
              <button type="button" class="wp-seg-btn is-active" data-search-type="all" data-i18n="search_type_all">All</button>
              <button type="button" class="wp-seg-btn" data-search-type="chapter" data-i18n="search_chapter">Chapters</button>
              <button type="button" class="wp-seg-btn" data-search-type="topic">Topics</button>
              <button type="button" class="wp-seg-btn" data-search-type="notice" data-i18n="search_notice">Notices</button>
              <button type="button" class="wp-seg-btn" data-search-type="ebook">Ebooks</button>
            </div>
          </div>
          <div id="wpSearchResults" class="wp-feed-list"></div>
          <div id="wpSearchNoResults" class="wp-muted" hidden data-i18n="search_no_results"></div>
        </div>
      </section>

      <!-- 8. Reports & Moderation -->
      <section class="wp-panel" data-wp-panel="reports" hidden>
        <div class="card wp-selector-actions">
          <div class="wp-seg" id="wpReportFilterSeg" role="group" aria-label="Filter reports">
            <button type="button" class="wp-seg-btn is-active" data-report-st="pending" data-i18n="reports_pending">Pending</button>
            <button type="button" class="wp-seg-btn" data-report-st="" data-i18n="users_all_roles">All</button>
            <button type="button" class="wp-seg-btn" data-report-st="approved" data-i18n="reports_approved">Approved</button>
            <button type="button" class="wp-seg-btn" data-report-st="resolved" data-i18n="reports_resolved">Resolved</button>
            <button type="button" class="wp-seg-btn" data-report-st="rejected" data-i18n="reports_rejected">Rejected</button>
          </div>
          <input type="hidden" id="wpReportFilter" value="pending" />
          <button type="button" id="wpReportLoadBtn" class="wp-btn" data-i18n="reports_refresh">
            <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Refresh</span>
          </button>
        </div>
        <div id="wpReportsBox" class="wp-stack"></div>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2>Reported Community Doubts</h2>
              <p class="wp-muted">Student messages flagged inside Community Study Rooms.</p>
            </div>
            <span class="wp-badge wp-badge-warn" id="wpCommReportsBadge">0 flagged</span>
          </div>
          <div id="wpCommunityReportsBox" class="wp-stack"></div>
        </div>
      </section>

      <!-- 8.5. Bilingual Completeness / Missing-Field Report (sub-phase 7.3) -->
      <section class="wp-panel" data-wp-panel="bilingual-report" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="bilingual_title">Bilingual Completeness</h2>
              <p class="wp-muted" data-i18n="bilingual_desc">EN/HI/UR completion status per chapter, missing-field report, and per-language preview.</p>
            </div>
          </div>
          <div id="wpBilingualBox" class="wp-stack"></div>
        </div>
      </section>

      <!-- 8.75. Safe Import & Provenance (sub-phase 7.5) -->
      <section class="wp-panel" data-wp-panel="import-provenance" hidden>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="import_title">Safe Import &amp; Provenance</h2>
              <p class="wp-muted" data-i18n="import_desc">Dry-run, row errors, duplicate handling, rollback snapshots, and source/citation provenance for CSV/JSON imports.</p>
            </div>
          </div>
          <div class="wp-grid-2">
            <div class="card wp-stack">
              <div class="wp-card-head">
                <div>
                  <h3 data-i18n="import_dryrun_title">Dry-Run / Import</h3>
                  <p class="wp-muted" data-i18n="import_dryrun_desc">Validate rows without writing, then import with rollback snapshot.</p>
                </div>
              </div>
              <form id="wpImportForm" class="wp-stack" enctype="multipart/form-data" method="post" action="/api/admin/content/import">
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
                <label class="wp-field">
                  <span data-i18n="import_source">Source</span>
                  <select id="wpImportSource" required>
                    <option value="csv" data-i18n="import_source_csv">CSV</option>
                    <option value="json" data-i18n="import_source_json">JSON</option>
                  </select>
                </label>
                <label class="wp-field">
                  <span data-i18n="import_target">Target</span>
                  <select id="wpImportTarget" required>
                    <option value="chapters" data-i18n="import_target_chapters">Chapters</option>
                    <option value="mcqs" data-i18n="import_target_mcqs">MCQs</option>
                    <option value="notices" data-i18n="import_target_notices">Notices</option>
                  </select>
                </label>
                <label class="wp-field">
                  <span data-i18n="import_class">Class</span>
                  <input type="text" id="wpImportClass" value="class12" placeholder="class12" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_subject">Subject</span>
                  <input type="text" id="wpImportSubject" value="physics" placeholder="physics" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_chapter">Chapter #</span>
                  <input type="number" id="wpImportChapter" value="1" min="1" max="200" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_citation">Source / Citation</span>
                  <input type="text" id="wpImportCitation" placeholder="e.g. NCERT Physics Class 12, Chapter 1" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_syllabus">Syllabus Version</span>
                  <input type="text" id="wpImportSyllabus" placeholder="e.g. 2027-BSEB" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_last_verified">Last Verified (YYYY-MM-DD)</span>
                  <input type="text" id="wpImportLastVerified" placeholder="2026-12-28" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_dup_strategy">Duplicate Handling</span>
                  <select id="wpImportDupStrategy">
                    <option value="skip" data-i18n="import_dup_skip">Skip duplicates</option>
                    <option value="replace" data-i18n="import_dup_replace">Replace duplicates</option>
                  </select>
                </label>
                <label class="wp-field">
                  <span data-i18n="import_file">Choose CSV/JSON file</span>
                  <input type="file" id="wpImportFile" accept=".csv,.json,text/csv,application/json" />
                </label>
                <label class="wp-field">
                  <span data-i18n="import_paste">Or paste CSV / JSON content</span>
                  <textarea id="wpImportText" rows="6" class="wp-code" placeholder='Paste CSV rows with headers, or a JSON array of objects...'></textarea>
                </label>
                <div class="wp-row-start" style="gap:8px;">
                  <button type="button" id="wpImportDryRunBtn" class="wp-btn wp-btn-ghost" data-i18n="import_btn_dryrun">
                    <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Dry-Run</span>
                  </button>
                  <button type="button" id="wpImportBtn" class="wp-btn wp-btn-primary" data-i18n="import_btn_import">
                    <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Import</span>
                  </button>
                </div>
                <p id="wpImportPreview" class="wp-muted"></p>
              </form>
            </div>
            <div class="card wp-stack">
              <div class="wp-card-head">
                <div>
                  <h3 data-i18n="import_results_title">Dry-Run Results</h3>
                  <p class="wp-muted" data-i18n="import_results_desc">Per-row status: ok / skipped (duplicate) / error with messages.</p>
                </div>
              </div>
              <div id="wpImportSummary" class="wp-grid-4 wp-stack"></div>
              <div id="wpImportResultsBox" class="wp-stack"></div>
              <div class="wp-row-end" style="margin-top:8px;">
                <button type="button" id="wpImportRollbackBtn" class="wp-btn wp-btn-danger" data-i18n="import_btn_rollback" hidden>
                  <?= adminSvgIcon('undo', 'wp-svg wp-svg-sm') ?><span>Rollback Last Import</span>
                </button>
              </div>
            </div>
          </div>
          <div class="wp-divider"></div>
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h3 data-i18n="import_provenance_title">Provenance / Import History</h3>
                <p class="wp-muted" data-i18n="import_provenance_desc">Source, citation, syllabus version, last-verified date, and import actor per batch.</p>
              </div>
              <div class="wp-toolbar">
                <select id="wpProvTargetFilter">
                  <option value="" data-i18n="import_prov_all">All targets</option>
                  <option value="chapters" data-i18n="import_target_chapters">Chapters</option>
                  <option value="mcqs" data-i18n="import_target_mcqs">MCQs</option>
                  <option value="notices" data-i18n="import_target_notices">Notices</option>
                </select>
                <button type="button" id="wpProvLoadBtn" class="wp-btn wp-btn-sm" data-i18n="reports_refresh">
                  <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Refresh</span>
                </button>
                <button type="button" id="wpProvChecksBtn" class="wp-btn wp-btn-sm wp-btn-primary">
                  <?= adminSvgIcon('check-circle', 'wp-svg wp-svg-sm') ?><span>Run Content Checks</span>
                </button>
              </div>
            </div>
            <div id="wpProvChecksBox" class="wp-stack" hidden></div>
            <div id="wpProvBox" class="wp-stack"></div>
          </div>
        </div>
      </section>

      <!-- 9. Appearance & Feature Flags -->
      <section class="wp-panel" data-wp-panel="appearance" hidden>
        <form id="wpFlagsForm" class="card wp-stack" method="post" action="/api/admin/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="appearance_title">Appearance &amp; Feature Flags</h2>
              <p class="wp-muted" data-i18n="appearance_desc">Control banners, guest preview access, and default CBT exam parameters.</p>
            </div>
          </div>
          <div class="wp-switch-list">
            <label class="wp-switch-row">
              <div>
                <strong data-i18n="appearance_maintenance">Maintenance Mode</strong>
                <span class="wp-muted" data-i18n="appearance_maintenance_desc">Show a maintenance banner across learner pages</span>
              </div>
              <input type="checkbox" class="wp-switch" name="maintenance_mode" />
            </label>
            <label class="wp-switch-row">
              <div>
                <strong data-i18n="appearance_countdown">Exam Countdown Banner</strong>
                <span class="wp-muted" data-i18n="appearance_countdown_desc">Display upcoming BSEB/NEET/JEE countdown on portal home</span>
              </div>
              <input type="checkbox" class="wp-switch" name="countdown_banner_enabled" />
            </label>
            <label class="wp-switch-row">
              <div>
                <strong data-i18n="appearance_guest">Guest Notes &amp; Quiz Preview</strong>
                <span class="wp-muted" data-i18n="appearance_guest_desc">Allow visitors to read notes and try quizzes before signing in</span>
              </div>
              <input type="checkbox" class="wp-switch" name="guest_access_enabled" />
            </label>
          </div>
          <div class="wp-grid-2">
            <label class="wp-field"><span data-i18n="appearance_countdown_text_en">Countdown Banner Text (English)</span><input type="text" name="countdown_banner_text" placeholder="BSEB 2027 Boards start in..." /></label>
            <label class="wp-field"><span data-i18n="appearance_countdown_text_hi">Countdown Banner Text (Hindi)</span><input type="text" name="countdown_banner_text_hi" placeholder="BSEB 2027 बोर्ड परीक्षा शुरू होने में..." /></label>
          </div>
          <div class="wp-grid-3">
            <label class="wp-field"><span data-i18n="appearance_countdown_date">Countdown Target Date</span><input type="date" name="countdown_target_date" /></label>
            <label class="wp-field">
              <span data-i18n="appearance_theme">Default Theme</span>
              <select name="default_theme">
                <option value="system" data-i18n="theme_system">System</option>
                <option value="light" data-i18n="theme_light">Light</option>
                <option value="dark" data-i18n="theme_dark">Dark</option>
              </select>
            </label>
            <label class="wp-field">
              <span data-i18n="appearance_cbt_tier">Default CBT Tier</span>
              <select name="default_cbt_tier">
                <option value="foundation" data-i18n="mcq_tier_foundation">Foundation</option>
                <option value="board" data-i18n="mcq_tier_board">Board</option>
                <option value="neet" data-i18n="mcq_tier_neet">NEET</option>
                <option value="jee" data-i18n="mcq_tier_jee">JEE</option>
              </select>
            </label>
          </div>
          <div class="wp-grid-3">
            <label class="wp-field"><span data-i18n="appearance_cbt_count">Default CBT Question Count</span><input type="number" name="default_cbt_count" min="5" max="60" value="15" /></label>
          </div>
          <div class="wp-row-end">
            <button type="submit" class="wp-btn wp-btn-primary" data-i18n="appearance_save" title="Save feature flags (Ctrl+S / Cmd+S)">
              <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Save Feature Flags</span>
            </button>
          </div>
        </form>
      </section>

      <!-- 11. Page Builder (sub-phase 5.1 — builder foundation) -->
      <section class="wp-panel" data-wp-panel="builder" hidden>
        <div class="wp-builder-shell" id="wpBuilderRoot"></div>
      </section>

      <!-- Design Tokens & Live Preview (sub-phase 6.1 / 6.2) -->
      <section class="wp-panel" data-wp-panel="theme-tokens" hidden>
        <div id="wpThemeTokensRoot" class="wp-theme-tokens"></div>
        <div id="wpThemePreview" class="wp-theme-preview"></div>
      </section>

      <!-- Header, Footer & Navigation (sub-phase 6.3) -->
      <section class="wp-panel" data-wp-panel="theme-layout" hidden>
        <div id="wpThemeLayoutRoot" class="wp-theme-layout"></div>
      </section>

      <section class="wp-panel" data-wp-panel="theme-presets" hidden>
        <div id="wpThemePresetsRoot" class="wp-theme-presets"></div>
      </section>

      <!-- Custom CSS editor (sub-phase 6.6 — safe customization) -->
      <section class="wp-panel" data-wp-panel="theme-css" hidden>
        <div id="wpThemeCssRoot" class="wp-theme-css"></div>
      </section>

      <!-- 10. Tools & Backup -->
      <section class="wp-panel" data-wp-panel="tools" hidden>
        <div class="wp-grid-2">
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="tools_backup_title">Database Backup &amp; Export</h2>
                <p class="wp-muted" data-i18n="tools_backup_desc">Full backup of database (users without password hashes, roles, settings, teams, reports, audit logs), notes/content files, media metadata, page builder layout, and theme config.</p>
              </div>
            </div>
            <div class="wp-row-start">
              <button type="button" id="wpExportBtn" class="wp-btn wp-btn-primary" data-i18n="tools_download_backup">
                <?= adminSvgIcon('download', 'wp-svg wp-svg-sm') ?><span>Download Backup JSON</span>
              </button>
            </div>
            <div class="wp-divider"></div>
            <div class="wp-stack">
              <h3 data-i18n="tools_restore_title">Restore / Import JSON</h3>
              <p class="wp-muted" data-i18n="tools_restore_desc">Restore settings, custom roles, teams, report statuses, layout, theme, notes/content, and media metadata from a verified backup JSON. Select which sections to restore.</p>
              <div class="wp-row-start">
                <input type="file" id="wpImportBackupFile" accept=".json,application/json" />
                <button type="button" id="wpImportBackupBtn" class="wp-btn wp-btn-danger" data-i18n="tools_restore_btn">
                  <?= adminSvgIcon('upload', 'wp-svg wp-svg-sm') ?><span>Restore / Import JSON</span>
                </button>
              </div>
            </div>
          </div>
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="tools_health_title">Data Health Check</h2>
                <p class="wp-muted" data-i18n="tools_health_desc">Runtime driver and required notes_data files.</p>
              </div>
            </div>
            <div id="wpHealthTable" class="wp-feed-list"></div>
          </div>
        </div>
        <div class="card wp-stack">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="tools_audit_title">Audit Logs</h2>
              <p class="wp-muted" data-i18n="tools_audit_desc">Chronological record of admin, CMS, and moderation actions.</p>
            </div>
          </div>
          <div id="wpAuditTable"></div>
        </div>
      </section>

      <!-- 11. Settings -->
      <section class="wp-panel" data-wp-panel="settings" hidden>
        <form id="wpSettingsForm" class="card wp-stack wp-form-narrow" method="post" action="/api/admin/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="settings_title">General Settings</h2>
              <p class="wp-muted" data-i18n="settings_desc">Core branding, default language, and team invitation link configuration.</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="settings_site_title">Site Title</span><input type="text" name="site_title" placeholder="AbhyasOS" /></label>
          <label class="wp-field"><span data-i18n="settings_invite_url">Team Invite Base URL</span><input type="url" name="invite_base_url" placeholder="https://abhyasos.dpdns.org" /></label>
          <div class="wp-grid-2">
            <label class="wp-field"><span data-i18n="settings_logo_url">Site Logo URL</span><input type="text" name="site_logo" placeholder="/uploads/logo.png or https://..." /></label>
            <label class="wp-field"><span data-i18n="settings_favicon_url">Site Favicon URL</span><input type="text" name="site_favicon" placeholder="/favicon.ico or https://..." /></label>
          </div>
          <label class="wp-field">
            <span data-i18n="settings_default_lang">Default Language</span>
            <select name="default_language">
              <option value="hi" data-i18n="settings_hi">Hindi (हिंदी)</option>
              <option value="en" data-i18n="settings_en">English</option>
            </select>
          </label>

          <!-- Email settings -->
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="email_title">Email Settings</h2>
              <p class="wp-muted" data-i18n="email_desc">Configure outbound email for password reset and contact messages using PHP mail() (no external provider needed).</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="email_from">From Address</span><input type="email" name="EMAIL_FROM" placeholder="noreply@example.com" /></label>
          <label class="wp-field"><span data-i18n="email_from_name">From Name</span><input type="text" name="EMAIL_FROM_NAME" placeholder="AbhyasOS" /></label>
          <label class="wp-field"><span data-i18n="email_admin">Admin Notify Address</span><input type="email" name="EMAIL_ADMIN_NOTIFY" placeholder="admin@example.com" /></label>
          <label class="wp-field"><span data-i18n="email_subject_prefix">Subject Prefix</span><input type="text" name="EMAIL_SUBJECT_PREFIX" placeholder="[AbhyasOS]" /></label>
          <!-- Email settings saved above -->
          <!-- Firebase Cloud Messaging -->
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="fcm_title">Firebase Cloud Messaging</h2>
              <p class="wp-muted" data-i18n="fcm_desc">Send push notifications to registered users (requires FCM server key in .env).</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="fcm_title">Title</span><input type="text" id="fcm_title" name="fcm_title" placeholder="New update available" /></label>
          <label class="wp-field"><span data-i18n="fcm_body">Body</span><input type="text" id="fcm_body" name="fcm_body" placeholder="Check out the new features!" /></label>
          <label class="wp-field"><span data-i18n="fcm_token">Device Token</span><input type="text" id="fcm_token" name="fcm_token" placeholder="FCM registration token" /></label>
          <div class="wp-grid-2">
            <label class="wp-field"><span data-i18n="fcm_topic">Topic</span><input type="text" id="fcm_topic" name="fcm_topic" placeholder="e.g. news, alerts, general" /></label>
            <label class="wp-field wp-field-switch"><span data-i18n="fcm_send_to_topic">Send to Topic</span>
              <input type="checkbox" name="fcm_send_to_topic" class="wp-switch-input" />
              <span class="wp-switch-slider"></span></label>
          </div>
          <button type="button" id="wpFcmSendBtn" class="wp-btn wp-btn-primary" data-i18n="fcm_send">Send Notification</button>
          <div id="wpFcmStatus" class="status alert alert-secondary" role="status" style="margin-top:10px;"></div>

          <!-- AdSense -->
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="adsense_title">AdSense Configuration</h2>
              <p class="wp-muted" data-i18n="adsense_desc">Enable AdSense to display ads on portal pages.</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="adsense_client_id">AdSense Client ID</span><input type="text" name="adsense_client_id" placeholder="ca-pub-XXXXXXXXXXXXXXXX" /></label>
          <label class="wp-field wp-field-switch">
            <span data-i18n="adsense_enabled">Enable AdSense</span>
            <input type="checkbox" name="adsense_enabled" class="wp-switch-input" />
            <span class="wp-switch-slider"></span>
          </label>
          <small class="muted" style="font-size:11px; margin-top:10px;">AdSense approval required from Google.</small>

          <!-- SEO -->
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="seo_title">SEO Configuration</h2>
              <p class="wp-muted" data-i18n="seo_desc">Configure SEO meta tags for better search engine visibility.</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="seo_title">Site Title</span><input type="text" name="seo_title" placeholder="AbhyasOS" /></label>
          <label class="wp-field"><span data-i18n="seo_description">Site Description</span><input type="text" name="seo_description" placeholder="Bilingual Study & Exam Prep Platform" /></label>
          <label class="wp-field"><span data-i18n="seo_keywords">Keywords</span><input type="text" name="seo_keywords" placeholder="education, study, notes, cbse, bseb, neet, jee" /></label>
          <label class="wp-field"><span data-i18n="seo_author">Author</span><input type="text" name="seo_author" placeholder="AbhyasOS" /></label>

          <!-- Google Analytics -->
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="ga_measurement_id">Google Analytics</h2>
              <p class="wp-muted" data-i18n="ga_desc">Track visitor behavior with Google Analytics 4.</p>
            </div>
          </div>
          <label class="wp-field"><span data-i18n="ga_measurement_id">GA Measurement ID</span><input type="text" name="ga_measurement_id" placeholder="G-XXXXXXXXXX" /></label>
          <label class="wp-field wp-field-switch">
            <span data-i18n="ga_enabled">Enable Analytics</span>
            <input type="checkbox" name="ga_enabled" class="wp-switch-input" />
            <span class="wp-switch-slider"></span>
          </label>
          <div class="wp-row-end">
            <button type="submit" class="wp-btn wp-btn-primary">
              <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Save Settings</span>
            </button>
          </div>
        </form>
      </section>

      <!-- 11.5 Staff Account Protection (Phase 9.1) -->
      <section class="wp-panel" data-wp-panel="security" hidden>
        <div class="wp-grid-2">
          <!-- MFA toggle -->
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="security_mfa_title">MFA / Second Factor</h2>
                <p class="wp-muted" data-i18n="security_mfa_desc">Enable TOTP-based two-factor login for your staff account.</p>
              </div>
            </div>
            <div class="wp-switch-list">
              <label class="wp-switch-row">
                <div>
                  <strong data-i18n="security_mfa_enabled">Two-factor authentication (TOTP)</strong>
                  <span class="wp-muted" data-i18n="security_mfa_enabled_desc">Require a TOTP code in addition to password on sign-in.</span>
                </div>
                <input type="checkbox" class="wp-switch" id="secMfaToggle" />
              </label>
            </div>
            <div id="secMfaStatus" class="wp-muted wp-stack"></div>
            <div class="wp-row-end" style="gap:8px;">
              <button type="button" id="secMfaSaveBtn" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="security_mfa_save">Save MFA Setting</button>
            </div>
          </div>

          <!-- Idle timeout -->
          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2 data-i18n="security_idle_title">Idle Session Timeout</h2>
                <p class="wp-muted" data-i18n="security_idle_desc">Force re-login after the configured period of admin inactivity.</p>
              </div>
            </div>
            <div class="wp-switch-list">
              <label class="wp-field">
                <span data-i18n="security_idle_minutes">Idle timeout (minutes)</span>
                <input type="number" id="secIdleMinutes" name="admin_idle_timeout_minutes" min="5" max="10080" value="30" />
                <span class="wp-muted" data-i18n="security_idle_desc_hint">Set to 0 to disable idle timeout.</span>
              </label>
            </div>
            <div class="wp-row-end">
              <button type="button" id="secIdleSaveBtn" class="wp-btn wp-btn-sm wp-btn-primary" data-i18n="security_idle_save">Save Timeout</button>
            </div>
          </div>
        </div>

        <!-- Sessions / devices list -->
        <section class="card wp-stack" id="secSessionsCard">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="security_sessions_title">Active Sessions &amp; Devices</h2>
              <p class="wp-muted" data-i18n="security_sessions_desc">View and revoke active sign-in sessions for your account.</p>
            </div>
          </div>
          <div class="wp-toolbar wp-stack">
            <button type="button" id="secRevokeOthersBtn" class="wp-btn wp-btn-ghost wp-btn-sm" data-i18n="security_revoke_others">Revoke All Other Sessions</button>
          </div>
          <div id="secSessionsList" class="wp-feed-list"></div>
        </section>

        <!-- Login alerts -->
        <section class="card wp-stack" id="secAlertsCard">
          <div class="wp-card-head">
            <div>
              <h2 data-i18n="security_alerts_title">Login Alerts</h2>
              <p class="wp-muted" data-i18n="security_alerts_desc">New-device and successful sign-in alerts for your account.</p>
            </div>
          </div>
          <div id="secAlertsList" class="wp-feed-list"></div>
        </section>
      </section>

      <!-- 12. AI Console (OpenCode BYO / Super Admin Global + Exam Cron Control) -->
      <section class="wp-panel" data-wp-panel="ai" hidden>
        <div class="wp-grid-2">
          <form id="wpAiSettingsForm" class="card wp-stack" method="post" action="/api/admin/ai/settings">
          <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
            <div class="wp-card-head">
              <div>
                <h2>AI &amp; Model Configuration</h2>
                <p class="wp-muted">Configure an OpenAI-compatible endpoint (OpenCode / OpenRouter / custom) and switch models anytime. Keys stay masked on server.</p>
              </div>
            </div>
            <div class="wp-seg" id="wpAiScopeSeg" role="tablist" aria-label="AI settings scope">
              <button type="button" class="wp-seg-btn is-active" data-ai-scope="personal">My Personal Key</button>
              <button type="button" class="wp-seg-btn" id="wpAiGlobalScopeBtn" data-ai-scope="global" hidden>Global &amp; Cron (Super Admin)</button>
            </div>
            <label class="wp-field">
              <span>OpenAI-Compatible Base URL</span>
              <input type="url" id="wpAiBaseUrl" name="base_url" placeholder="https://openrouter.ai/api/v1" />
            </label>
            <div class="wp-grid-2">
              <label class="wp-field">
                <span>Free Model Preset</span>
                <select id="wpAiModelPreset">
                  <option value="">-- Pick preset or enter custom --</option>
                </select>
              </label>
              <label class="wp-field">
                <span>Active Model ID</span>
                <input type="text" id="wpAiModelInput" name="model" placeholder="deepseek/deepseek-r1:free" maxlength="140" />
              </label>
            </div>
            <label class="wp-field">
              <span>API Key <small id="wpAiKeyStatus" class="wp-muted">(Not set)</small></span>
              <input type="password" id="wpAiApiKey" name="api_key" placeholder="sk-... (leave blank to keep existing key)" autocomplete="new-password" />
            </label>
            <div id="wpAiGlobalOnlyFields" class="wp-stack" hidden>
              <label class="wp-field">
                <span>Optional Gemini API Key Fallback <small id="wpAiGeminiStatus" class="wp-muted">(Not set)</small></span>
                <input type="password" id="wpAiGeminiKey" name="gemini_api_key" placeholder="AIza... (optional for cron &amp; news summaries)" autocomplete="new-password" />
              </label>
              <label class="wp-row-start" style="gap:8px; cursor:pointer;">
                <input type="checkbox" id="wpAiAutoPublish" name="auto_publish" />
                <span>Auto-format &amp; publish cron exam notices with AI</span>
              </label>
            </div>
            <div class="wp-row-end" style="gap:8px;">
              <button type="button" id="wpAiCronBtn" class="wp-btn wp-btn-ghost" hidden>
                <?= adminSvgIcon('refresh', 'wp-svg wp-svg-sm') ?><span>Run Exam Cron Now</span>
              </button>
              <button type="submit" class="wp-btn wp-btn-primary">
                <?= adminSvgIcon('save', 'wp-svg wp-svg-sm') ?><span>Save AI Settings</span>
              </button>
            </div>
          </form>

          <div class="card wp-stack">
            <div class="wp-card-head">
              <div>
                <h2>AI Runner &amp; News Publisher</h2>
                <p class="wp-muted">Run tasks with your selected model, summarize exam notices, or push popup alerts directly to students.</p>
              </div>
            </div>
            <div class="wp-row-start" style="flex-wrap:wrap; gap:6px;">
              <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-ai-preset="Format recent BSEB, CBSE, JEE, NEET, IISER, Navodaya and Sainik School notices into crisp 1-line headlines + Hinglish student summaries.">Format Notices</button>
              <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-ai-preset="Create 3 important board-level Physics MCQs with 4 options and short explanations in Hindi &amp; English.">Draft MCQs</button>
              <button type="button" class="wp-btn wp-btn-ghost wp-btn-sm" data-ai-preset="Write a concise registration reminder popup alert (Title + 1-line summary) for NEET &amp; JEE aspirants.">Registration Alert</button>
            </div>
            <form id="wpAiRunForm" class="wp-stack" method="post" action="/api/admin/ai/run">
            <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <label class="wp-field">
                <span>Prompt / Task</span>
                <textarea id="wpAiPrompt" rows="4" required placeholder="Ask AI to format notices, draft study cards, summarize updates, etc..."></textarea>
              </label>
              <div class="wp-row-end">
                <button type="submit" id="wpAiRunBtn" class="wp-btn wp-btn-primary">Run AI</button>
              </div>
            </form>
            <label class="wp-field">
              <span>Output <small id="wpAiProviderLabel" class="wp-muted"></small></span>
              <textarea id="wpAiOutput" rows="5" readonly placeholder="AI response will appear here..."></textarea>
            </label>
            <div id="wpAiPublishWrap" class="wp-stack" hidden>
              <div class="wp-divider"></div>
              <h3>Publish Direct Popup Notice (Super Admin)</h3>
              <form id="wpAiPublishNoticeForm" class="wp-stack" method="post" action="/api/admin/ai/publish-notice">
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
                <label class="wp-field">
                  <span>Headline (max 140 chars)</span>
                  <input type="text" id="wpAiNoticeTitle" maxlength="140" required placeholder="JEE Main 2027 Registration Open — Apply Before Deadline" />
                </label>
                <label class="wp-field">
                  <span>1-Line Summary</span>
                  <input type="text" id="wpAiNoticeSummary" maxlength="260" placeholder="NTA has opened JEE Main online forms. Tap to view official circular." />
                </label>
                <div class="wp-grid-3">
                  <label class="wp-field">
                    <span>Target Exam</span>
                    <select id="wpAiNoticeTarget">
                      <option value="all">All Students</option>
                      <option value="bseb">BSEB (Board)</option>
                      <option value="cbse">CBSE (Board)</option>
                      <option value="jee">JEE</option>
                      <option value="neet">NEET</option>
                      <option value="iiser_iat">IISER IAT</option>
                      <option value="competitive">All Competitive</option>
                      <option value="under10_entrance">JNVST / Sainik / U10</option>
                    </select>
                  </label>
                  <label class="wp-field">
                    <span>Category</span>
                    <select id="wpAiNoticeCat">
                      <option value="registration">Registration</option>
                      <option value="admit_card">Admit Card</option>
                      <option value="result">Result</option>
                      <option value="exam_notice">Exam Notice</option>
                    </select>
                  </label>
                  <label class="wp-field">
                    <span>Priority</span>
                    <select id="wpAiNoticePriority">
                      <option value="high">High (Popup Alert)</option>
                      <option value="normal">Normal</option>
                    </select>
                  </label>
                </div>
                <label class="wp-field">
                  <span>Official URL</span>
                  <input type="url" id="wpAiNoticeUrl" placeholder="https://abhyasos.dpdns.org/feeds" />
                </label>
                <div class="wp-row-end">
                  <button type="submit" class="wp-btn wp-btn-primary">Publish Popup Notification</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>

  <!-- Command Palette (sub-phase 4.2) -->
  <div id="wpCmdPalette" class="wp-cmd-palette" hidden role="dialog" aria-modal="true" aria-labelledby="wpCmdPaletteTitle" aria-describedby="wpCmdPaletteDesc">
    <div class="wp-cmd-palette-backdrop" data-close-cmd-palette></div>
    <div class="wp-cmd-palette-card">
      <div class="wp-cmd-palette-head">
        <h2 id="wpCmdPaletteTitle" data-i18n="cmd_palette_title">Command Palette</h2>
        <p id="wpCmdPaletteDesc" class="wp-muted" data-i18n="cmd_palette_desc">Quick jump to chapters, users, settings, notices, and admin tasks</p>
        <button type="button" class="wp-cmd-palette-close" data-close-cmd-palette aria-label="Close command palette"><?= adminSvgIcon('x') ?></button>
      </div>
      <div class="wp-cmd-palette-search" role="search" aria-label="Search admin sections">
        <?= adminSvgIcon('search', 'wp-svg wp-svg-sm') ?>
        <input type="search" id="wpCmdPaletteInput" autocomplete="off" spellcheck="false" placeholder="Jump to chapters, users, settings…" />
      </div>
      <p id="wpCmdPaletteEmpty" class="wp-cmd-palette-empty" hidden data-i18n="cmd_palette_empty">No matching admin sections</p>
      <ul id="wpCmdPaletteResults" class="wp-cmd-palette-results" role="listbox" aria-label="Jump targets"></ul>
    </div>
  </div>

  <!-- Modal: Edit User Role & Suspension -->
  <div id="wpUserModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpUserModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpUserModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpUserModalTitle" data-i18n="users_manage_user">Manage User</h2>
          <p id="wpUserModalSub" class="wp-muted"></p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpUserModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpUserModalForm" class="wp-stack" method="post" action="/api/admin/users/role">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <input type="hidden" id="wpModalUserId" />
        <label class="wp-field">
          <span data-i18n="users_assigned_role">Assigned Role</span>
          <select id="wpModalUserRole"></select>
        </label>
        <label class="wp-switch-row">
          <div>
            <strong data-i18n="users_suspend_account">Suspend Account</strong>
            <span class="wp-muted" data-i18n="users_suspend_desc">Blocks sign-in and portal access until lifted</span>
          </div>
          <input type="checkbox" class="wp-switch" id="wpModalUserBanned" />
        </label>
        <label class="wp-field" id="wpModalBanReasonWrap">
          <span data-i18n="users_suspend_reason">Suspension Reason</span>
          <textarea id="wpModalBanReason" rows="2" maxlength="255" placeholder="Optional note shown in audit records..."></textarea>
        </label>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpUserModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="users_save_changes">Save Changes</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Reset User Password -->
  <div id="wpPasswordModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpPwModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpPasswordModal"></div>
    <div class="wp-modal-card wp-modal-sm">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpPwModalTitle" data-i18n="users_reset_pw">Reset User Password</h2>
          <p id="wpPwModalSub" class="wp-muted"></p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpPasswordModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpPasswordForm" class="wp-stack" method="post" action="/api/admin/users/reset-password">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <input type="hidden" id="wpPwUserId" />
        <label class="wp-field">
          <span data-i18n="users_new_pw">New Password (8–128 chars)</span>
          <input type="password" id="wpPwInput" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Enter temporary password" />
        </label>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpPasswordModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="users_update_pw">Update Password</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Create / Edit Custom Role -->
  <div id="wpRoleModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpRoleModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpRoleModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpRoleModalTitle" data-i18n="users_new_role">Create Custom Role</h2>
          <p class="wp-muted" data-i18n="users_matrix_desc">Configure granular capabilities or clone permissions from an existing role.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpRoleModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpRoleBuilderForm" class="wp-stack" method="post" action="/api/admin/roles/save">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="wp-grid-2">
          <label class="wp-field"><span data-i18n="users_role_key">Role Key</span><input type="text" name="roleKey" required pattern="[a-z0-9_]{2,48}" placeholder="content_reviewer" /></label>
          <label class="wp-field"><span data-i18n="users_display_name">Display Name</span><input type="text" name="displayName" required maxlength="80" placeholder="Content Reviewer" /></label>
        </div>
        <label class="wp-field">
          <span data-i18n="users_clone_from">Clone Capabilities From (optional)</span>
          <select name="cloneFrom" id="wpCloneFrom"><option value="" data-i18n="users_clone_placeholder">Custom checkboxes below</option></select>
        </label>
        <div class="wp-field">
          <span data-i18n="users_capabilities">Capabilities</span>
          <div id="wpCapCheckboxes" class="wp-cap-grid"></div>
        </div>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpRoleModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="users_save_changes">Save Role</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Insert Image into Notes Editor -->
  <div id="wpImageModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpImgModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpImageModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpImgModalTitle" data-i18n="image_modal_title">Insert Image or Diagram</h2>
          <p class="wp-muted" data-i18n="image_modal_desc">Paste an image URL or choose from uploaded assets.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpImageModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpImageForm" class="wp-stack" method="post" action="/api/admin/media/upload">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <label class="wp-field"><span data-i18n="image_url">Image URL</span><input type="text" id="wpImgUrl" required placeholder="/uploads/diagram_abc123.png or https://..." /></label>
        <label class="wp-field"><span data-i18n="image_alt">Alt Text / Caption</span><input type="text" id="wpImgAlt" placeholder="Electric field lines around a dipole" /></label>
        <div class="wp-field">
          <span data-i18n="image_pick">Pick from Uploaded Media</span>
          <div id="wpImgLibrary" class="wp-img-picker"></div>
        </div>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpImageModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="image_insert">Insert Image</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Import MCQs (CSV or JSON) -->
  <div id="wpMcqImportModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpImportTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpMcqImportModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpImportTitle" data-i18n="import_modal_title">Import MCQs (CSV / JSON)</h2>
          <p class="wp-muted" data-i18n="import_modal_desc">Upload a file or paste JSON array / CSV with headers: question, questionEn, optA..optD, optAEn..optDEn, correctIndex, explanation, explanationEn, topicId, tier.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpMcqImportModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpMcqImportForm" class="wp-stack" enctype="multipart/form-data" method="post" action="/api/admin/content/chapter-notes">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <label class="wp-field">
          <span data-i18n="import_choose_file">Choose CSV or JSON file</span>
          <input type="file" id="wpMcqImportFile" accept=".csv,.json,text/csv,application/json" />
        </label>
        <label class="wp-field">
          <span data-i18n="import_paste">Or paste CSV / JSON content</span>
          <textarea id="wpMcqImportText" rows="7" class="wp-code" placeholder='[{"question":"...","questionEn":"...","options":["A","B","C","D"],"optionsEn":["A","B","C","D"],"correctIndex":0,"tier":"board"}]'></textarea>
        </label>
        <label class="wp-field">
          <span data-i18n="import_mode">Import Mode</span>
          <select id="wpImportMode">
            <option value="append" data-i18n="import_mode_append">Append to existing chapter MCQs</option>
            <option value="replace" data-i18n="import_mode_replace">Replace all chapter MCQs</option>
          </select>
        </label>
        <p id="wpMcqImportPreview" class="wp-muted"></p>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpMcqImportModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="import_btn">Import MCQs</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Create User -->
  <div id="wpCreateUserModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpCreateUserTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpCreateUserModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpCreateUserTitle" data-i18n="users_add_user">Add New User</h2>
          <p class="wp-muted" data-i18n="users_add_user_desc">Create a student or staff account directly.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpCreateUserModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpCreateUserForm" class="wp-stack" method="post" action="/api/admin/users">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="wp-grid-2">
          <label class="wp-field"><span data-i18n="users_full_name">Full Name</span><input type="text" name="name" required minlength="2" maxlength="120" placeholder="Student or Staff Name" /></label>
          <label class="wp-field"><span data-i18n="users_email">Email Address</span><input type="email" name="email" required maxlength="190" placeholder="user@abhyasos.in" /></label>
        </div>
        <div class="wp-grid-2">
          <label class="wp-field"><span data-i18n="users_password">Password (8–128 chars)</span><input type="password" name="password" required minlength="8" maxlength="128" autocomplete="new-password" /></label>
          <label class="wp-field"><span data-i18n="users_role">Role</span><select name="role" id="wpCreateUserRole"></select></label>
        </div>
        <div class="wp-grid-2">
          <label class="wp-field">
            <span data-i18n="users_class">Class</span>
            <select name="studentClass">
              <?php foreach ($classOptions as $val => $lbl): ?>
                <option value="<?= Http::esc($val) ?>"><?= Http::esc($lbl) ?></option>
              <?php endforeach; ?>
            </select>
          </label>
          <label class="wp-field">
            <span data-i18n="users_board">Board</span>
            <select name="board">
              <option value="bseb">BSEB</option>
              <option value="cbse">CBSE</option>
              <option value="neet" data-i18n="mcq_tier_neet">NEET</option>
              <option value="jee" data-i18n="mcq_tier_jee">JEE</option>
            </select>
          </label>
        </div>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn" id="wpAutoFillDemoBtn">🎭 Fill Demo Credentials</button>
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpCreateUserModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="users_create_user">Create User</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit Notice -->
  <div id="wpNoticeModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpNoticeModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpNoticeModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpNoticeModalTitle" data-i18n="users_edit_notice">Edit Notice</h2>
          <p class="wp-muted" data-i18n="users_notice_desc">Update official circular or notice details.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpNoticeModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpNoticeModalForm" class="wp-stack" method="post" action="/api/admin/feeds/item/update">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <input type="hidden" name="id" />
        <label class="wp-field"><span data-i18n="cms_title_en">Title (English)</span><input type="text" name="titleEn" required maxlength="300" /></label>
        <label class="wp-field"><span data-i18n="cms_title_hi">Title (Hindi)</span><input type="text" name="titleHi" maxlength="300" /></label>
        <div class="wp-grid-3">
          <label class="wp-field"><span data-i18n="dashboard_category">Category</span><input type="text" name="category" maxlength="80" /></label>
          <label class="wp-field"><span data-i18n="dashboard_circular_no">Circular No</span><input type="text" name="circularNo" maxlength="40" /></label>
          <label class="wp-field"><span data-i18n="users_notice_issued">Issued Date</span><input type="date" name="issuedDate" /></label>
        </div>
        <label class="wp-field"><span data-i18n="dashboard_official_url">Official URL</span><input type="url" name="url" placeholder="https://..." /></label>
        <label class="wp-field"><span data-i18n="dashboard_summary">Summary</span><textarea name="summaryEn" rows="3" maxlength="800"></textarea></label>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpNoticeModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="users_save_notice">Save Notice</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Create / Edit Team / Batch -->
  <div id="wpTeamModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpTeamModalTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpTeamModal"></div>
    <div class="wp-modal-card">
      <div class="wp-modal-head">
        <div>
          <h2 id="wpTeamModalTitle" data-i18n="teams_modal_title">New Team / Batch</h2>
          <p class="wp-muted" data-i18n="teams_modal_desc">Configure cohort track, tier, and capacity.</p>
        </div>
        <button type="button" class="wp-modal-close" data-close-modal="wpTeamModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <form id="wpTeamModalForm" class="wp-stack" method="post" action="/api/admin/teams/save">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <input type="hidden" name="id" value="0" />
        <label class="wp-field"><span data-i18n="teams_modal_team_name">Team / Batch Name</span><input type="text" name="name" required minlength="2" maxlength="120" placeholder="Class 12 Physics Batch A" /></label>
        <div class="wp-grid-2">
          <label class="wp-field">
            <span data-i18n="users_class">Class</span>
            <select name="classId">
              <?php foreach ($classOptions as $val => $lbl): ?>
                <option value="<?= Http::esc($val) ?>"><?= Http::esc($lbl) ?></option>
              <?php endforeach; ?>
            </select>
          </label>
          <label class="wp-field">
            <span data-i18n="cms_subject">Subject</span>
            <select name="subjectId">
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="mathematics">Mathematics</option>
              <option value="hindi">Hindi</option>
              <option value="english">English</option>
              <option value="socialscience">Social Science</option>
            </select>
          </label>
        </div>
        <div class="wp-grid-2">
          <label class="wp-field">
            <span data-i18n="teams_modal_tier">Tier</span>
            <select name="tier">
              <option value="foundation" data-i18n="mcq_tier_foundation">Foundation</option>
              <option value="board" selected data-i18n="mcq_tier_board">Board</option>
              <option value="neet" data-i18n="mcq_tier_neet">NEET</option>
              <option value="jee" data-i18n="mcq_tier_jee">JEE</option>
            </select>
          </label>
          <label class="wp-field"><span data-i18n="teams_modal_max_members">Max Members</span><input type="number" name="maxMembers" min="2" max="500" value="50" required /></label>
        </div>
        <div class="wp-modal-foot">
          <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpTeamModal" data-i18n="users_cancel">Cancel</button>
          <button type="submit" class="wp-btn wp-btn-primary" data-i18n="teams_save">Save Team</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Confirm Action (replaces native confirm()) -->
  <div id="wpConfirmModal" class="wp-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wpConfirmTitle">
    <div class="wp-modal-backdrop" data-close-modal="wpConfirmModal"></div>
    <div class="wp-modal-card wp-modal-sm">
      <div class="wp-modal-head">
        <h2 id="wpConfirmTitle" data-i18n="teams_confirm_title">Confirm Action</h2>
        <button type="button" class="wp-modal-close" data-close-modal="wpConfirmModal" aria-label="Close modal"><?= adminSvgIcon('x') ?></button>
      </div>
      <p id="wpConfirmBody" class="wp-muted"></p>
      <div class="wp-modal-foot">
        <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpConfirmModal" data-i18n="users_cancel">Cancel</button>
        <button type="button" id="wpConfirmOkBtn" class="wp-btn wp-btn-danger" data-i18n="confirm_btn">Confirm</button>
      </div>
    </div>
  </div>

  <!-- Synced 4-Tab Mobile Admin Bottom Navigation (matches Android Admin Bar) -->
  <nav id="wpBottomBar" class="wp-bottom-bar" aria-label="Admin Navigation" hidden>
    <button type="button" class="wp-bbar-item is-active" data-wp-bbar="home">
      <?= adminSvgIcon('dashboard', 'wp-svg wp-svg-sm') ?>
      <span>Home</span>
    </button>
    <button type="button" class="wp-bbar-item" data-wp-bbar="users">
      <?= adminSvgIcon('users', 'wp-svg wp-svg-sm') ?>
      <span>Users</span>
    </button>
    <button type="button" class="wp-bbar-item" data-wp-bbar="content">
      <?= adminSvgIcon('chapters', 'wp-svg wp-svg-sm') ?>
      <span>Content</span>
    </button>
    <button type="button" class="wp-bbar-item" data-wp-bbar="system">
      <?= adminSvgIcon('settings', 'wp-svg wp-svg-sm') ?>
      <span>System</span>
    </button>
  </nav>

  <script src="<?= Http::esc(Http::assetUrl('/assets/js/admin-core.js')) ?>" defer></script>
  <script defer>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .catch(function(err) { console.log('SW registration failed:', err); });
    }
  </script>
</body>
</html>
