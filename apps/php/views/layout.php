<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;

/** @var string $activePage */
/** @var string $pageTitle */
/** @var string $contentView */
/** @var array<string, string> $siteSettings */
/** @var string $siteTitle */
/** @var bool $guestAccessEnabled */
/** @var array<int, array<string, string>> $classes */
/** @var bool $maintenanceMode */
/** @var string $maintenanceBannerText */

function assetUrl(string $path): string
{
    $clean = '/' . ltrim($path, '/');
    $publicDir = dirname(__DIR__) . '/public';
    $srcFull = $publicDir . $clean;
    $srcMtime = is_file($srcFull) ? @filemtime($srcFull) : false;

    if (str_starts_with($clean, '/assets/js/') && !str_starts_with($clean, '/assets/js/dist/')) {
        $distRel = '/assets/js/dist/' . substr($clean, strlen('/assets/js/'));
        $distFull = $publicDir . $distRel;
        $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
        if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
            return $distRel . '?v=' . $distMtime;
        }
    } elseif (str_starts_with($clean, '/assets/css/') && !str_starts_with($clean, '/assets/css/dist/')) {
        $distRel = '/assets/css/dist/' . substr($clean, strlen('/assets/css/'));
        $distFull = $publicDir . $distRel;
        $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
        if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
            return $distRel . '?v=' . $distMtime;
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
            . '<defs><linearGradient id="abh-php-g1" x1="10" y1="6" x2="54" y2="56" gradientUnits="userSpaceOnUse">'
            . '<stop stop-color="var(--brand, #10B981)"/><stop offset="1" stop-color="var(--accent-spark, #06B6D4)"/>'
            . '</linearGradient></defs>'
            . '<rect x="1" y="1" width="62" height="62" rx="16" fill="var(--bg, #09090B)" stroke="var(--border-strong, #334155)" stroke-width="2"/>'
            . '<path d="M9 45C17 41.5 25 41.5 32 45.5C39 41.5 47 41.5 55 45V53.5C47 50 39 50 32 54C25 50 17 50 9 53.5V45Z" fill="url(#abh-php-g1)"/>'
            . '<path d="M31 45.8H33V53.2H31V45.8Z" fill="var(--accent-spark, #06B6D4)"/>'
            . '<path fill-rule="evenodd" d="M32 12L45 44H38.2L35.8 36H28.2L25.8 44H19L32 12ZM32 24L34.2 30.5H29.8L32 24Z" fill="url(#abh-php-g1)"/>'
            . '<path d="M26.8 35H37.2L38.6 39H25.4L26.8 35Z" fill="var(--accent-spark, #06B6D4)"/>'
            . '<path d="M32 4L33.4 8.6L38 10L33.4 11.4L32 16L30.6 11.4L26 10L30.6 8.6L32 4Z" fill="var(--accent-spark, #06B6D4)"/>'
            . '</svg>';
    }

    $paths = [
        'dashboard' => '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        'notes' => '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        'flashcards' => '<rect x="2" y="6" width="16" height="12" rx="2"/><path d="M6 2h14a2 2 0 0 1 2 2v12"/>',
        'revision' => '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
        'cbt' => '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        'analytics' => '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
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
        'print' => '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
        'more' => '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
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
    ['id' => 'syllabus', 'href' => '/syllabus', 'label' => 'Syllabus & Calendar'],
    ['id' => 'leaderboard', 'href' => '/leaderboard', 'label' => 'Leaderboard'],
    ['id' => 'feeds', 'href' => '/feeds', 'label' => 'Official Feeds'],
    ['id' => 'team', 'href' => '/team', 'label' => 'Team Hub'],
    ['id' => 'print', 'href' => '/print', 'label' => 'Print Studio'],
    ['id' => 'settings', 'href' => '/settings', 'label' => 'Settings & Profile'],
    ['id' => 'admin', 'href' => '/admin', 'label' => 'Admin Console'],
];

$bottomTabs = [
    ['id' => 'dashboard', 'href' => '/dashboard', 'label' => 'Home'],
    ['id' => 'notes', 'href' => '/notes', 'label' => 'Notes'],
    ['id' => 'cbt', 'href' => '/cbt', 'label' => 'CBT'],
    ['id' => 'revision', 'href' => '/revision', 'label' => 'Revise'],
];
?>
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title><?= Http::esc($pageTitle) ?></title>
  <meta name="description" content="AbhyasOS — Class 6–12 BSEB/CBSE + NEET/JEE bilingual notes, topic-scoped MCQs, CBT mocks, flashcards, and team rooms." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="<?= Http::esc(assetUrl('/assets/css/tokens.css')) ?>" />
  <link rel="stylesheet" href="<?= Http::esc(assetUrl('/assets/css/app.css')) ?>" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
  <meta name="theme-color" content="#10B981" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="AbhyasOS" />
</head>
<body data-page="<?= Http::esc($activePage) ?>" data-guest-access="<?= ($guestAccessEnabled ?? true) ? '1' : '0' ?>">
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="topbar-brand-row">
        <button type="button" id="mobileNavToggle" class="icon-btn mobile-only" aria-label="Open menu" aria-expanded="false" aria-controls="navDrawerPanel">
          <?= portalSvg('menu') ?>
        </button>
        <a class="brand" href="/dashboard">
          <span class="brand-emblem"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
          <span class="brand-wordmark">Abhyas<span class="brand-wordmark-os">OS</span></span>
        </a>
      </div>
      <nav id="primaryNav" class="nav" aria-label="Primary">
        <?php foreach ($navItems as $item): ?>
          <a href="<?= Http::esc($item['href']) ?>"
             data-nav-key="<?= Http::esc($item['id']) ?>"
             class="nav-link<?= $activePage === $item['id'] ? ' is-active' : '' ?>">
            <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
            <span class="nav-text"><?= Http::esc($item['label']) ?></span>
          </a>
        <?php endforeach; ?>
      </nav>
      <div class="topbar-actions">
        <button type="button" id="globalSearchBtn" class="icon-btn" title="Global Search (chapters, topics, formulas, notices)" aria-label="Global Search">
          <?= portalSvg('search', 'ui-svg ui-svg-sm') ?>
        </button>
        <select id="quickClassSwitcher" class="select-sm class-switcher" aria-label="Quick class switcher">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
              <?= Http::esc($cls['label']) ?>
            </option>
          <?php endforeach; ?>
        </select>
        <button type="button" id="globalLangToggle" class="btn btn-ghost btn-sm" title="Switch language (Hindi / English)">
          <?= portalSvg('globe', 'ui-svg ui-svg-sm lang-toggle-icon') ?>
          <span id="globalLangLabel">HI / EN</span>
        </button>
        <button type="button" id="themeToggle" class="icon-btn" title="Switch Light / Dark theme" aria-label="Switch Light or Dark theme">
          <span id="themeToggleIcon"><?= portalSvg('moon', 'ui-svg ui-svg-sm') ?></span>
        </button>
        <button type="button" id="authBtn" class="btn btn-primary btn-sm">Sign In</button>
      </div>
    </div>
  </header>

  <!-- Clean Slide-Over Navigation Drawer -->
  <div id="navDrawerBackdrop" class="nav-drawer-backdrop" hidden aria-hidden="true">
    <aside id="navDrawerPanel" class="nav-drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation Menu">
      <div class="nav-drawer-head">
        <a href="/settings" class="drawer-profile-card">
          <span class="brand-emblem" id="drawerAvatar"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
          <div style="min-width:0;">
            <div class="nav-drawer-title" id="drawerStudentName">AbhyasOS</div>
            <div class="nav-drawer-sub" id="drawerStudentMeta">Class 6–12 · BSEB/CBSE &amp; NEET/JEE</div>
          </div>
        </a>
        <button type="button" id="btnCloseNavDrawer" class="icon-btn" aria-label="Close menu">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <div class="nav-drawer-body">
        <div class="nav-drawer-label" id="drawerSectionStudy">Study Workspace</div>
        <div class="drawer-study-grid">
          <?php foreach ($drawerStudyItems as $item): ?>
            <a href="<?= Http::esc($item['href']) ?>"
               data-nav-key="<?= Http::esc($item['id']) ?>"
               class="nav-drawer-item<?= $activePage === $item['id'] ? ' is-active' : '' ?>">
              <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
              <span class="nav-text"><?= Http::esc($item['label']) ?></span>
            </a>
          <?php endforeach; ?>
        </div>
        <div class="nav-drawer-label" id="drawerSectionPortal" style="margin-top:16px;">Portal &amp; Tools</div>
        <div class="drawer-nav-list">
          <?php foreach ($drawerPortalItems as $item): ?>
            <a href="<?= Http::esc($item['href']) ?>"
               data-nav-key="<?= Http::esc($item['id']) ?>"
               class="nav-drawer-item<?= $activePage === $item['id'] ? ' is-active' : '' ?>">
              <?= portalSvg($item['id'], 'ui-svg ui-svg-sm nav-icon') ?>
              <span class="nav-text"><?= Http::esc($item['label']) ?></span>
            </a>
          <?php endforeach; ?>
        </div>
      </div>
      <div class="nav-drawer-foot" style="padding:12px 14px; border-top:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <span class="muted" style="font-size:12px; font-weight:600;">Theme</span>
        <select id="themeSelect" class="select-sm" aria-label="Color Theme">
          <option value="light">Studio Light</option>
          <option value="dark">Obsidian Dark</option>
          <option value="sepia">Warm Sepia</option>
          <option value="editorial">Editorial Paper</option>
          <option value="midnight">Midnight Slate</option>
          <option value="cyber">Cyber Contrast</option>
          <option value="eye-shield">Eye-Shield Amber</option>
        </select>
      </div>
    </aside>
  </div>

  <div id="appToastRegion" class="toast-region" aria-live="polite" aria-atomic="true"></div>

  <!-- Global Search Modal (chapters, topics, formulas, notices) -->
  <div id="globalSearchModal" class="modal" hidden role="dialog" aria-modal="true" aria-label="Global Search">
    <div class="modal-card search-modal-card stack">
      <div class="modal-head" style="margin-bottom:10px;">
        <h2 id="searchModalTitle" style="margin:0;">Global Search</h2>
        <button type="button" id="searchModalClose" class="icon-btn" aria-label="Close"><?= portalSvg('x', 'ui-svg ui-svg-sm') ?></button>
      </div>
      <label class="field" style="margin:0 0 10px;">
        <span style="font-size:12px;">Search chapters, topics, formulas, notices</span>
        <input type="text" id="globalSearchInput" placeholder="e.g. Electrostatics, Photosynthesis, BSEB notice" autocomplete="off" />
      </label>
      <div id="globalSearchResults" style="flex:1; overflow-y:auto; gap:8px;"></div>
      <p id="globalSearchEmpty" class="muted empty-state" hidden style="padding:16px; text-align:center;">No results found.</p>
    </div>
  </div>

  <!-- Cookie / Privacy Consent Banner (dismissible, stored in localStorage) -->
  <div id="cookieBanner" class="cookie-banner" hidden role="dialog" aria-label="Cookie consent">
    <div class="cookie-banner-card card stack">
      <p class="cookie-text">
        AbhyasOS uses essential cookies to keep your session, test progress, and preferences (language, theme) working.
        No personal data is shared with third parties. <a href="/privacy" id="cookiePrivacyLink" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
      </p>
      <div class="actions" style="justify-content:flex-end; gap:8px; margin-top:8px;">
        <button type="button" id="cookieAcceptBtn" class="btn btn-primary btn-sm">I Agree</button>
      </div>
    </div>
  </div>

  <?php if (!empty($siteSettings['countdown_banner_enabled']) && $siteSettings['countdown_banner_text'] !== ''): ?>
    <div class="countdown-banner" role="status" aria-live="polite">
      <?= Http::esc($siteSettings['countdown_banner_text']) ?>
    </div>
  <?php endif; ?>

  <main class="container main-content">
    <?php if (!empty($maintenanceMode)): ?>
      <div class="card empty-state">
        <h2>Maintenance</h2>
        <p><?= Http::esc($maintenanceBannerText ?? 'Site is under maintenance. Please check back shortly.') ?></p>
      </div>
    <?php else: ?>
      <div id="guestGateBanner" class="card stack" hidden>
        <h2>Sign in required</h2>
        <p class="muted">Guest access is currently disabled by the administrator. Please sign in to continue.</p>
        <div class="actions no-print">
          <button type="button" id="guestGateSignInBtn" class="btn btn-primary btn-sm">Sign In</button>
        </div>
      </div>
      <?php require $contentView; ?>
    <?php endif; ?>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span id="footerCopy">AbhyasOS · Class 6–12 BSEB/CBSE &amp; NEET/JEE Study Portal</span>
      <span id="sessionIndicator" class="muted">Guest session</span>
    </div>
  </footer>

  <!-- Mobile Bottom Navigation -->
  <nav class="bottom-nav mobile-only" aria-label="Mobile Navigation">
    <?php foreach ($bottomTabs as $bt): ?>
      <a href="<?= Http::esc($bt['href']) ?>"
         data-bottom-key="<?= Http::esc($bt['id']) ?>"
         class="bottom-tab<?= $activePage === $bt['id'] ? ' is-active' : '' ?>">
        <?= portalSvg($bt['id'], 'ui-svg ui-svg-sm') ?>
        <span class="bottom-tab-lbl"><?= Http::esc($bt['label']) ?></span>
      </a>
    <?php endforeach; ?>
    <button type="button" id="bottomMoreBtn" class="bottom-tab" aria-label="More">
      <?= portalSvg('more', 'ui-svg ui-svg-sm') ?>
      <span class="bottom-tab-lbl">More</span>
    </button>
  </nav>

  <!-- Auth Modal (Persistent HttpOnly PHP session cookie + CSRF token) -->
  <div id="authModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
      <div class="modal-head">
        <h2 id="authModalTitle">Sign in to AbhyasOS</h2>
        <button type="button" id="authModalClose" class="icon-btn" aria-label="Close">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <div class="tabs" role="tablist" aria-label="Account mode">
        <button type="button" class="tab is-active" data-auth-tab="login" role="tab" aria-selected="true" tabindex="0">Sign In</button>
        <button type="button" class="tab" data-auth-tab="register" role="tab" aria-selected="false" tabindex="-1">Create Account</button>
      </div>
      <form id="authForm" class="stack">
        <label class="field" id="authNameWrap" hidden>
          <span>Full Name</span>
          <input type="text" name="name" maxlength="120" placeholder="Student name" />
        </label>
        <label class="field">
          <span>Email</span>
          <input type="email" name="email" required maxlength="190" placeholder="student@example.com" autocomplete="username" />
        </label>
        <label class="field">
          <span>Password</span>
          <input type="password" name="password" required minlength="8" maxlength="128" placeholder="Minimum 8 characters" autocomplete="current-password" />
        </label>
        <div id="authExtraWrap" class="grid-2" hidden>
          <label class="field">
            <span>Class</span>
            <select name="class">
              <?php foreach (Catalog::all() as $cls): ?>
                <option value="<?= Http::esc($cls['id']) ?>">
                  <?= Http::esc($cls['label']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </label>
          <label class="field">
            <span>Medium</span>
            <select name="medium">
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <button type="submit" id="authSubmitBtn" class="btn btn-primary">Sign In</button>
        <p style="margin:4px 0 0;"><a href="/settings#resetRequestForm" id="authForgotLink" class="muted" style="font-size:12.5px;">Forgot password?</a></p>
        <p id="authStatus" class="status" role="status"></p>
      </form>
    </div>
  </div>

  <!-- First-Visit Setup Wizard (Name + Class only) -->
  <div id="setupWizardModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="setupWizardTitle">
      <div class="modal-head">
        <h2 id="setupWizardTitle">Quick Setup</h2>
      </div>
      <p id="setupWizardDesc" class="muted">Tell us your name and class to personalize notes, flashcards, and tests. Switch anytime from the top bar.</p>
      <form id="setupWizardForm" class="stack">
        <label class="field">
          <span>Your Name</span>
          <input type="text" name="studentName" required maxlength="60" placeholder="Enter your name" />
        </label>
        <label class="field">
          <span>Class / Exam Track</span>
          <select name="studentClass" required>
            <?php foreach (Catalog::all() as $cls): ?>
              <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
                <?= Http::esc($cls['label']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </label>
        <button type="submit" class="btn btn-primary">Start Studying</button>
      </form>
    </div>
  </div>

  <script nomodule defer src="<?= Http::esc(assetUrl('/assets/js/legacy-banner.js')) ?>"></script>
  <script src="<?= Http::esc(assetUrl('/assets/js/core.js')) ?>" defer></script>
  <?php
  $routeScripts = match ($activePage) {
      'notes' => ['/assets/js/notes-reader.js'],
      'cbt' => ['/assets/js/cbt-engine.js'],
      'print' => ['/assets/js/print.js'],
      default => ['/assets/js/features.js'],
  };
  foreach ($routeScripts as $scriptPath):
  ?>
    <script src="<?= Http::esc(assetUrl($scriptPath)) ?>" defer></script>
  <?php endforeach; ?>
</body>
</html>
