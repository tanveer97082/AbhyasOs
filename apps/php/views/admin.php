<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Operations</p>
      <h1>Admin Console</h1>
    </div>
    <button type="button" id="adminRefreshBtn" class="btn btn-sm">Refresh Overview</button>
  </div>

  <p id="adminStatus" class="status" role="status"></p>

  <!-- One-time first-run setup form (shown only when zero admin accounts exist yet) -->
  <form id="adminSetupForm" class="card stack" hidden>
    <h2>First-Run Admin Setup</h2>
    <p class="muted">No administrator account exists yet. Claim the first admin account to lock this setup form.</p>
    <div class="grid-2">
      <label class="field">
        <span>Admin Name</span>
        <input type="text" name="name" required maxlength="120" placeholder="Administrator" />
      </label>
      <label class="field">
        <span>Email</span>
        <input type="email" name="email" required maxlength="190" placeholder="admin@example.com" />
      </label>
    </div>
    <label class="field">
      <span>Password (min 10 chars)</span>
      <input type="password" name="password" required minlength="10" maxlength="128" />
    </label>
    <label class="field" id="adminSetupTokenWrap" hidden>
      <span>Setup Token (from ADMIN_SETUP_TOKEN)</span>
      <input type="password" name="setupToken" />
    </label>
    <button type="submit" class="btn btn-primary">Claim Admin Account</button>
  </form>

  <div id="adminMetrics" class="kpi-grid section" hidden></div>
  <div id="adminTables" class="stack section" hidden></div>
</section>
