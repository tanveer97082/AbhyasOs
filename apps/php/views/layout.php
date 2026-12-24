<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $activePage */
/** @var string $pageTitle */
/** @var string $contentView */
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
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= Http::esc($pageTitle) ?></title>
  <meta name="description" content="AbhyasOS pure PHP portal — Class 6–12 BSEB/CBSE + NEET/JEE notes, topic-scoped MCQs, CBT mocks, and team rooms." />
  <link rel="stylesheet" href="/assets/css/app.css" />
</head>
<body data-page="<?= Http::esc($activePage) ?>">
  <header class="topbar">
    <div class="container topbar-inner">
      <a class="brand" href="/dashboard">
        <span class="brand-mark">A</span>
        <span class="brand-text">Abhyas<strong>OS</strong><small>Class 6–12 · NEET / JEE</small></span>
      </a>
      <nav class="nav" aria-label="Primary">
        <?php foreach ($navItems as $item): ?>
          <a href="<?= Http::esc($item['href']) ?>"
             class="nav-link<?= $activePage === $item['id'] ? ' is-active' : '' ?>">
            <?= Http::esc($item['label']) ?>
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
        <button type="button" id="themeToggle" class="btn btn-ghost btn-sm">Theme</button>
        <button type="button" id="authBtn" class="btn btn-primary btn-sm">Sign In</button>
      </div>
    </div>
  </header>

  <main class="container main-content">
    <?php require $contentView; ?>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span>AbhyasOS · Pure PHP 8.2+ Portal (Zero Vite/TS runtime)</span>
      <span id="sessionIndicator" class="muted">Guest session</span>
    </div>
  </footer>

  <!-- Lightweight Auth Modal (Bearer JWT held strictly in JS memory) -->
  <div id="authModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
      <div class="modal-head">
        <h2 id="authModalTitle">Sign in to AbhyasOS</h2>
        <button type="button" id="authModalClose" class="btn btn-ghost btn-sm" aria-label="Close">Close</button>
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
          <input type="email" name="email" required maxlength="190" placeholder="student@example.com" />
        </label>
        <label class="field">
          <span>Password</span>
          <input type="password" name="password" required minlength="8" maxlength="128" placeholder="Minimum 8 characters" />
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

  <!-- Lightweight First-Visit Setup Wizard (Name + Class only) -->
  <div id="setupWizardModal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="setupWizardTitle">
      <div class="modal-head">
        <h2 id="setupWizardTitle">Quick Setup</h2>
      </div>
      <p class="muted">Tell us your name and class to personalize notes, flashcards, and tests. You can switch anytime from the top bar.</p>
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
