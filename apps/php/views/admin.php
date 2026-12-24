<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $pageTitle */
$menuItems = [
    ['id' => 'dashboard', 'label' => 'Dashboard', 'icon' => 'DB'],
    ['id' => 'chapters', 'label' => 'Chapters & Notes', 'icon' => 'CN'],
    ['id' => 'mcqs', 'label' => 'MCQ Bank & Tagger', 'icon' => 'MQ'],
    ['id' => 'media', 'label' => 'Media & Ebooks', 'icon' => 'ME'],
    ['id' => 'feeds', 'label' => 'Feeds & Notices', 'icon' => 'FN'],
    ['id' => 'teams', 'label' => 'Teams & Batches', 'icon' => 'TB'],
    ['id' => 'users', 'label' => 'Users & Roles', 'icon' => 'UR'],
    ['id' => 'reports', 'label' => 'Reports & Mod', 'icon' => 'RM'],
    ['id' => 'appearance', 'label' => 'Appearance & Flags', 'icon' => 'AF'],
    ['id' => 'tools', 'label' => 'Tools & Backup', 'icon' => 'TL'],
    ['id' => 'settings', 'label' => 'Settings', 'icon' => 'ST'],
];
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= Http::esc($pageTitle) ?></title>
  <link rel="stylesheet" href="/assets/css/admin.css" />
</head>
<body data-page="admin" class="wp-body">
  <!-- Top Admin Bar (#1d2327) -->
  <header class="wp-topbar">
    <div class="wp-topbar-left">
      <button type="button" id="wpSidebarToggle" class="wp-icon-btn" aria-label="Toggle sidebar">Menu</button>
      <a href="/dashboard" class="wp-brand">AbhyasOS <span>CMS</span></a>
      <div class="wp-dropdown" id="wpNewMenu">
        <button type="button" id="wpNewBtn" class="wp-bar-btn">+ New</button>
        <div class="wp-dropdown-list" id="wpNewList" hidden>
          <button type="button" data-quick-jump="chapters">New Chapter / Edit Notes</button>
          <button type="button" data-quick-jump="feeds">New Notice</button>
          <button type="button" data-quick-jump="teams">New Team Test</button>
        </div>
      </div>
    </div>
    <div class="wp-topbar-right">
      <span id="wpHealthBadge" class="wp-pill wp-pill-ok">System Ready</span>
      <span id="wpRoleBadge" class="wp-pill" hidden>Role</span>
      <button type="button" id="wpAuthBtn" class="wp-bar-btn">Sign In</button>
    </div>
  </header>

  <div class="wp-shell">
    <!-- Collapsible Left Sidebar (#1d2327 / #2c3338) -->
    <aside id="wpSidebar" class="wp-sidebar" aria-label="Admin navigation">
      <nav class="wp-menu">
        <?php foreach ($menuItems as $m): ?>
          <button type="button" class="wp-menu-item<?= $m['id'] === 'dashboard' ? ' is-active' : '' ?>" data-wp-nav="<?= Http::esc($m['id']) ?>">
            <span class="wp-menu-icon"><?= Http::esc($m['icon']) ?></span>
            <span class="wp-menu-label"><?= Http::esc($m['label']) ?></span>
          </button>
        <?php endforeach; ?>
      </nav>
      <div class="wp-sidebar-foot">
        <a href="/dashboard" class="wp-menu-item"><span class="wp-menu-icon">ST</span><span class="wp-menu-label">Visit Portal</span></a>
      </div>
    </aside>

    <!-- Main wp-admin Workspace -->
    <main class="wp-main">
      <div class="wp-page-head">
        <h1 id="wpSectionTitle">Dashboard</h1>
        <p id="wpStatus" class="wp-status" role="status"></p>
      </div>

      <!-- Inline Login / First-Run Super Admin Claim Card -->
      <section id="wpAuthGate" class="wp-card wp-gate" hidden>
        <div id="wpSetupWrap" hidden>
          <h2>First-Run Super Admin Setup</h2>
          <p class="wp-muted">No Super Admin exists yet. Create the owner account to lock this setup form.</p>
          <form id="wpSetupForm" class="wp-stack">
            <label class="wp-field"><span>Name</span><input type="text" name="name" required maxlength="120" /></label>
            <label class="wp-field"><span>Email</span><input type="email" name="email" required maxlength="190" /></label>
            <label class="wp-field"><span>Password (min 10 chars)</span><input type="password" name="password" required minlength="10" /></label>
            <label class="wp-field" id="wpSetupTokenWrap" hidden><span>Setup Token</span><input type="password" name="setupToken" /></label>
            <button type="submit" class="wp-btn wp-btn-primary">Claim Super Admin</button>
          </form>
        </div>
        <div id="wpLoginWrap">
          <h2>Sign in to AbhyasOS wp-admin</h2>
          <p class="wp-muted">Use any staff account (super_admin, admin, content_editor, subject_expert, teacher, moderator, support).</p>
          <form id="wpLoginForm" class="wp-stack">
            <label class="wp-field"><span>Email</span><input type="email" name="email" required /></label>
            <label class="wp-field"><span>Password</span><input type="password" name="password" required /></label>
            <button type="submit" class="wp-btn wp-btn-primary">Log In</button>
          </form>
        </div>
      </section>

      <!-- 1. Dashboard ("At a Glance") -->
      <section class="wp-panel" data-wp-panel="dashboard" hidden>
        <div id="wpGlanceGrid" class="wp-kpi-grid"></div>
        <div class="wp-grid-2">
          <div class="wp-card wp-stack">
            <h2>Quick Notice</h2>
            <form id="wpQuickNoticeForm" class="wp-stack">
              <label class="wp-field"><span>Title</span><input type="text" name="titleEn" required maxlength="300" placeholder="BSEB / NEET / JEE Update" /></label>
              <div class="wp-grid-2">
                <label class="wp-field"><span>Category</span><input type="text" name="category" value="Official Update" /></label>
                <label class="wp-field"><span>Circular No</span><input type="text" name="circularNo" placeholder="PR-420/2026" /></label>
              </div>
              <label class="wp-field"><span>Official URL</span><input type="url" name="url" placeholder="https://biharboardonline.bihar.gov.in/" /></label>
              <label class="wp-field"><span>Summary</span><textarea name="summaryEn" rows="2" placeholder="Concise notice summary..."></textarea></label>
              <button type="submit" class="wp-btn wp-btn-primary">Publish Notice</button>
            </form>
          </div>
          <div class="wp-stack">
            <div class="wp-card wp-stack">
              <h2>Recent Activity</h2>
              <div id="wpRecentActivity" class="wp-stack"></div>
            </div>
            <div class="wp-card wp-stack">
              <h2>Pending Reports</h2>
              <div id="wpPendingReports" class="wp-stack"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. Chapters & Notes CMS -->
      <section class="wp-panel" data-wp-panel="chapters" hidden>
        <div class="wp-card wp-toolbar">
          <select id="cmsClass"><option value="class12">Class 12 BSEB</option><option value="class12cbse">Class 12 CBSE</option><option value="class11">Class 11</option><option value="class10">Class 10</option></select>
          <select id="cmsSubject"><option value="physics">Physics</option><option value="chemistry">Chemistry</option><option value="biology">Biology</option><option value="mathematics">Mathematics</option></select>
          <input type="number" id="cmsChapterId" min="1" max="50" value="1" class="wp-num" />
          <button type="button" id="cmsLoadBtn" class="wp-btn wp-btn-primary">Load Chapter</button>
        </div>
        <div class="wp-grid-2">
          <form id="cmsSaveForm" class="wp-card wp-stack">
            <h2>Chapter Notes Editor</h2>
            <label class="wp-field"><span>Title (English)</span><input type="text" name="titleEnglish" id="cmsTitleEn" /></label>
            <label class="wp-field"><span>Title (Hindi)</span><input type="text" name="titleHindi" id="cmsTitleHi" /></label>
            <label class="wp-field"><span>Overview</span><textarea name="overview" id="cmsOverview" rows="2"></textarea></label>
            <label class="wp-field"><span>fullNotesHtml (Live Preview in sandboxed frame)</span><textarea name="fullNotesHtml" id="cmsHtml" rows="10" class="wp-code"></textarea></label>
            <div class="wp-row">
              <select name="status" id="cmsStatus"><option value="published">Published</option><option value="draft">Draft</option></select>
              <button type="button" id="cmsPreviewBtn" class="wp-btn">Refresh Preview</button>
              <button type="submit" class="wp-btn wp-btn-primary">Save Chapter</button>
            </div>
          </form>
          <div class="wp-card wp-stack">
            <h2>Sandboxed Live Preview</h2>
            <iframe id="cmsPreviewFrame" class="wp-preview" sandbox="" title="Notes live preview"></iframe>
            <h3>Topic Taxonomy (JSON)</h3>
            <textarea id="cmsTaxJson" rows="6" class="wp-code"></textarea>
            <button type="button" id="cmsSaveTaxBtn" class="wp-btn">Save Taxonomy</button>
          </div>
        </div>
      </section>

      <!-- 3. MCQ Bank & Bulk Tagger -->
      <section class="wp-panel" data-wp-panel="mcqs" hidden>
        <div class="wp-card wp-toolbar">
          <select id="mcqClass"><option value="class12">Class 12 BSEB</option><option value="class12cbse">Class 12 CBSE</option><option value="class11">Class 11</option><option value="class10">Class 10</option></select>
          <select id="mcqSubject"><option value="physics">Physics</option><option value="chemistry">Chemistry</option><option value="biology">Biology</option><option value="mathematics">Mathematics</option></select>
          <input type="number" id="mcqChapterId" min="1" max="50" value="1" class="wp-num" />
          <button type="button" id="mcqLoadBtn" class="wp-btn">Load MCQs</button>
          <button type="button" id="mcqBulkSaveBtn" class="wp-btn wp-btn-primary">Save Bulk Tags</button>
        </div>
        <div id="mcqTableBox" class="wp-card"></div>
      </section>

      <!-- 4. Media & Ebooks Manager -->
      <section class="wp-panel" data-wp-panel="media" hidden>
        <div class="wp-grid-2">
          <form id="mediaUploadForm" class="wp-card wp-stack">
            <h2>Upload PDF or Diagram (Max 5 MB)</h2>
            <input type="file" id="mediaFileInput" accept=".pdf,.png,.jpg,.jpeg,.webp" required />
            <button type="submit" class="wp-btn wp-btn-primary">Upload Media</button>
            <div id="mediaFilesList" class="wp-stack"></div>
          </form>
          <form id="ebookSaveForm" class="wp-card wp-stack">
            <h2>Add / Update Official Ebook Entry</h2>
            <div class="wp-grid-2">
              <label class="wp-field"><span>Subject ID</span><input type="text" name="subjectId" value="physics" required /></label>
              <label class="wp-field"><span>Chapter #</span><input type="number" name="ch" value="1" min="1" required /></label>
            </div>
            <label class="wp-field"><span>Title (English)</span><input type="text" name="titleEn" required /></label>
            <label class="wp-field"><span>English PDF URL</span><input type="text" name="urlEn" placeholder="https://ncert.nic.in/..." /></label>
            <label class="wp-field"><span>Hindi PDF URL</span><input type="text" name="urlHi" placeholder="https://ncert.nic.in/..." /></label>
            <button type="submit" class="wp-btn wp-btn-primary">Save Ebook Entry</button>
          </form>
        </div>
      </section>

      <!-- 5. Feeds & Notices -->
      <section class="wp-panel" data-wp-panel="feeds" hidden>
        <div class="wp-card wp-stack">
          <h2>Published Notices (bseb_2027_notices.json)</h2>
          <div id="wpNoticesList" class="wp-stack"></div>
        </div>
      </section>

      <!-- 6. Teams & Batches -->
      <section class="wp-panel" data-wp-panel="teams" hidden>
        <div class="wp-card wp-stack">
          <div class="wp-row">
            <h2>Active Teams &amp; Batches</h2>
            <a href="/team" class="wp-btn wp-btn-primary">+ Create Team Test</a>
          </div>
          <div id="wpTeamsTable"></div>
        </div>
      </section>

      <!-- 7. Users & Custom Role Builder -->
      <section class="wp-panel" data-wp-panel="users" hidden>
        <div class="wp-card wp-toolbar">
          <input type="text" id="wpUserSearch" placeholder="Search name or email..." />
          <select id="wpUserRoleFilter"><option value="">All Roles</option></select>
          <button type="button" id="wpUserFilterBtn" class="wp-btn wp-btn-primary">Filter</button>
        </div>
        <div id="wpUsersTable" class="wp-card"></div>

        <div class="wp-card wp-stack">
          <div class="wp-row">
            <h2>Custom Role Builder &amp; Capabilities Matrix</h2>
            <span class="wp-muted">Super Admin can create, clone, or delete custom roles</span>
          </div>
          <form id="wpRoleBuilderForm" class="wp-stack wp-subcard">
            <div class="wp-grid-3">
              <label class="wp-field"><span>Role Key</span><input type="text" name="roleKey" required placeholder="content_reviewer" /></label>
              <label class="wp-field"><span>Display Name</span><input type="text" name="displayName" required placeholder="Content Reviewer" /></label>
              <label class="wp-field"><span>Clone From (optional)</span><select name="cloneFrom" id="wpCloneFrom"><option value="">— Custom checkboxes —</option></select></label>
            </div>
            <div id="wpCapCheckboxes" class="wp-cap-grid"></div>
            <button type="submit" class="wp-btn wp-btn-primary">Save / Create Role</button>
          </form>
          <div id="wpRolesMatrix" class="wp-stack"></div>
        </div>
      </section>

      <!-- 8. Reports & Moderation -->
      <section class="wp-panel" data-wp-panel="reports" hidden>
        <div class="wp-card wp-toolbar">
          <select id="wpReportFilter"><option value="pending">Pending</option><option value="">All</option><option value="approved">Approved</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select>
          <button type="button" id="wpReportLoadBtn" class="wp-btn wp-btn-primary">Refresh</button>
        </div>
        <div id="wpReportsBox" class="wp-stack"></div>
      </section>

      <!-- 9. Appearance & Feature Flags -->
      <section class="wp-panel" data-wp-panel="appearance" hidden>
        <form id="wpFlagsForm" class="wp-card wp-stack">
          <h2>Customizer &amp; Feature Flags</h2>
          <label class="wp-check"><input type="checkbox" name="maintenance_mode" /> <span>Maintenance Mode (show maintenance banner to learners)</span></label>
          <label class="wp-check"><input type="checkbox" name="countdown_banner_enabled" /> <span>Exam Countdown Banner</span></label>
          <label class="wp-field"><span>Countdown Banner Text</span><input type="text" name="countdown_banner_text" /></label>
          <label class="wp-check"><input type="checkbox" name="guest_access_enabled" /> <span>Allow Guest Notes &amp; Quiz Preview</span></label>
          <div class="wp-grid-2">
            <label class="wp-field"><span>Default CBT Tier</span><select name="default_cbt_tier"><option value="foundation">Foundation</option><option value="board">Board</option><option value="neet">NEET</option><option value="jee">JEE</option></select></label>
            <label class="wp-field"><span>Default CBT Question Count</span><input type="number" name="default_cbt_count" min="5" max="60" value="15" /></label>
          </div>
          <button type="submit" class="wp-btn wp-btn-primary">Save Feature Flags</button>
        </form>
      </section>

      <!-- 10. Tools & Backup -->
      <section class="wp-panel" data-wp-panel="tools" hidden>
        <div class="wp-grid-2">
          <div class="wp-card wp-stack">
            <h2>Database Backup &amp; Export</h2>
            <p class="wp-muted">Exports users (without password hashes), roles, settings, teams, reports, and recent audit logs.</p>
            <button type="button" id="wpExportBtn" class="wp-btn wp-btn-primary">Download Backup JSON</button>
          </div>
          <div class="wp-card wp-stack">
            <h2>notes_data Health Check</h2>
            <div id="wpHealthTable" class="wp-stack"></div>
          </div>
        </div>
        <div class="wp-card wp-stack">
          <h2>Audit Logs</h2>
          <div id="wpAuditTable"></div>
        </div>
      </section>

      <!-- 11. Settings -->
      <section class="wp-panel" data-wp-panel="settings" hidden>
        <form id="wpSettingsForm" class="wp-card wp-stack">
          <h2>General Settings</h2>
          <label class="wp-field"><span>Site Title</span><input type="text" name="site_title" /></label>
          <label class="wp-field"><span>Team Invite Base URL</span><input type="url" name="invite_base_url" /></label>
          <button type="submit" class="wp-btn wp-btn-primary">Save Settings</button>
        </form>
      </section>
    </main>
  </div>

  <script src="/assets/js/admin.js" defer></script>
</body>
</html>
