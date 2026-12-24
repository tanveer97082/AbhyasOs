<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $activePage */
/** @var string $pageTitle */
/** @var string $contentView */

function portalSvg(string $name, string $class = 'ui-svg'): string
{
    $paths = [
        'brand' => '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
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
        'x' => '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        'globe' => '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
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
?>
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= Http::esc($pageTitle) ?></title>
  <meta name="description" content="AbhyasOS — Class 6–12 BSEB/CBSE + NEET/JEE bilingual notes, topic-scoped MCQs, CBT mocks, flashcards, and team rooms." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/app.css" />
</head>
<body data-page="<?= Http::esc($activePage) ?>">
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="topbar-brand-row">
        <button type="button" id="mobileNavToggle" class="icon-btn mobile-only" aria-label="Toggle menu" aria-expanded="false">
          <?= portalSvg('menu') ?>
        </button>
        <a class="brand" href="/dashboard">
          <span class="brand-mark"><?= portalSvg('brand', 'ui-svg ui-svg-sm') ?></span>
          <span class="brand-wordmark">AbhyasOS</span>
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
        <select id="quickClassSwitcher" class="select-sm class-switcher" aria-label="Quick class switcher">
          <option value="class6">Class 6</option>
          <option value="class7">Class 7</option>
          <option value="class8">Class 8</option>
          <option value="class9">Class 9</option>
          <option value="class10">Class 10</option>
          <option value="class11">Class 11</option>
          <option value="class12" selected>Class 12 BSEB</option>
          <option value="class12cbse">Class 12 CBSE</option>
          <option value="neet_jee">NEET / JEE</option>
        </select>
        <button type="button" id="globalLangToggle" class="btn btn-ghost btn-sm" title="Switch language">
          <?= portalSvg('globe', 'ui-svg ui-svg-sm') ?>
          <span id="globalLangLabel">HI / EN</span>
        </button>
        <button type="button" id="themeToggle" class="icon-btn" title="Switch theme (Light / Dark / Sepia)" aria-label="Switch theme">
          <?= portalSvg('sun', 'ui-svg ui-svg-sm') ?>
        </button>
        <button type="button" id="authBtn" class="btn btn-primary btn-sm">Sign In</button>
      </div>
    </div>
  </header>

  <div id="appToastRegion" class="toast-region" aria-live="polite" aria-atomic="true"></div>

  <main class="container main-content">
    <?php require $contentView; ?>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span id="footerCopy">AbhyasOS · Class 6–12 BSEB/CBSE &amp; NEET/JEE Study Portal</span>
      <span id="sessionIndicator" class="muted">Guest session</span>
    </div>
  </footer>

  <!-- Auth Modal (Persistent HttpOnly PHP session cookie + CSRF token) -->
  <div id="authModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
      <div class="modal-head">
        <h2 id="authModalTitle">Sign in to AbhyasOS</h2>
        <button type="button" id="authModalClose" class="icon-btn" aria-label="Close">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <div class="tabs">
        <button type="button" class="tab is-active" data-auth-tab="login">Sign In</button>
        <button type="button" class="tab" data-auth-tab="register">Create Account</button>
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
              <option value="class12">Class 12 BSEB</option>
              <option value="class12cbse">Class 12 CBSE</option>
              <option value="class11">Class 11 BSEB</option>
              <option value="class11cbse">Class 11 CBSE</option>
              <option value="class10">Class 10</option>
              <option value="class9">Class 9</option>
              <option value="class8">Class 8</option>
              <option value="class7">Class 7</option>
              <option value="class6">Class 6</option>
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
            <option value="class6">Class 6</option>
            <option value="class7">Class 7</option>
            <option value="class8">Class 8</option>
            <option value="class9">Class 9</option>
            <option value="class10">Class 10</option>
            <option value="class11">Class 11</option>
            <option value="class12" selected>Class 12 BSEB</option>
            <option value="class12cbse">Class 12 CBSE</option>
            <option value="neet_jee">NEET / JEE</option>
          </select>
        </label>
        <button type="submit" class="btn btn-primary">Start Studying</button>
      </form>
    </div>
  </div>

  <script src="/assets/js/app.js" defer></script>
  <script src="/assets/js/features.js" defer></script>
</body>
</html>
