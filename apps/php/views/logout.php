<?php
declare(strict_types=1);

use App\Support\Http;
use App\Support\SessionService;

$logoutUser = is_array($ssrUser ?? null) ? $ssrUser : null;
$logoutRole = $logoutUser !== null ? portalRoleLabel((string) ($logoutUser['role'] ?? 'student')) : 'Guest';
$logoutClass = $logoutUser !== null ? (string) ($logoutUser['student_class'] ?? 'class12') : '';
?>
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-6 col-lg-4">
        <div class="card text-center">
          <div class="card-body">
            <div class="mb-3">
              <i class="bi bi-box-arrow-right text-primary" style="font-size:2rem;"></i>
            </div>
            <h1 class="card-title">Sign out of AbhyasOS?</h1>
            <p class="card-text text-body-secondary">
              You will be signed out of your AbhyasOS session on this device. Your saved notes and progress are kept on the server and will sync when you sign in again.
            </p>
            <?php if ($logoutUser !== null): ?>
              <div class="mb-3 p-3 bg-body-tertiary rounded">
                <p class="mb-1 small text-body-secondary">Current session</p>
                <strong><?= Http::esc((string) ($logoutUser['name'] ?? 'Student')) ?></strong><br>
                <span class="small"><?= Http::esc($logoutRole) ?> · <?= Http::esc($logoutClass) ?></span>
              </div>
            <?php endif; ?>
            <form id="logoutForm" action="/api/auth/logout" method="post">
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <button type="submit" class="btn btn-danger w-100 mb-2">Yes, Sign Out</button>
              <a href="/dashboard" class="btn btn-outline-secondary w-100" id="logoutCancelBtn">Cancel</a>
            </form>
            <script>
              (function () {
                var form = document.getElementById('logoutForm');
                var cancel = document.getElementById('logoutCancelBtn');
                if (!form) return;
                form.addEventListener('submit', function (e) {
                  e.preventDefault();
                  var btn = form.querySelector('button[type="submit"]');
                  if (btn) btn.disabled = true;
                  fetch(form.action, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/x-www-form-urlencoded',
                      'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: new URLSearchParams(new FormData(form)).toString(),
                  }).then(function () {
                    location.href = '/dashboard?signed_out=1';
                  }).catch(function (err) {
                    if (btn) btn.disabled = false;
                    alert(err && err.message ? err.message : 'Sign out failed. Please refresh and try again.');
                  });
                });
                if (cancel) cancel.addEventListener('click', function () { location.href = '/dashboard'; });
              })();
            </script>
            <p class="mt-3 small text-body-secondary">
              Not ready? <a href="/dashboard" class="text-decoration-underline">Return to dashboard</a>.
            </p>
            <div class="mt-3">
              <a href="/login" class="btn btn-outline-primary w-100"><i class="bi bi-box-arrow-in-right me-2"></i>Sign in again</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
