<?php
declare(strict_types=1);

use App\Support\Http;

$next = trim((string) ($_GET['next'] ?? ''));
if ($next !== '' && !str_starts_with($next, '/')) {
    $next = '';
}
?>
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-6 col-lg-4">
        <div class="card text-center border-danger-subtle">
          <div class="card-body p-4">
            <div class="mb-3">
              <i class="bi bi-clock text-danger" style="font-size:2.5rem;"></i>
            </div>
            <h1 class="card-title">Session expired</h1>
            <p class="card-text text-body-secondary">
              Your AbhyasOS session has expired. Please sign in again to continue. Your progress and saved data are safe on the server.
            </p>
            <?php if ($next !== ''): ?>
              <div class="mb-3 p-3 bg-body-tertiary rounded">
                <p class="mb-1 small text-body-secondary">Return after sign in</p>
                <span class="small text-truncate d-inline-block" style="max-width:100%;"><?= Http::esc($next) ?></span>
              </div>
              <script>
                try { sessionStorage.setItem('abhyas_next_url', <?= json_encode($next) ?>); } catch (e) {}
              </script>
            <?php endif; ?>
            <div class="mb-3">
              <span id="expiredCountdown" class="badge bg-secondary">Redirecting to sign in in <span id="expiredSeconds">10</span>s…</span>
            </div>
            <div class="d-grid gap-2">
              <button type="button" class="btn btn-primary" onclick="location.href='/login'" id="expiredSignInBtn">Sign in now</button>
              <a href="/" class="btn btn-outline-secondary">Go to home</a>
            </div>
            <p class="mt-3 small text-body-secondary">
              Or <a href="/dashboard?signin=1" class="text-decoration-underline">open the sign-in modal</a>.
            </p>
          </div>
        </div>
        <script>
          (function () {
            var seconds = 10;
            var el = document.getElementById('expiredSeconds');
            var badge = document.getElementById('expiredCountdown');
            var timer = setInterval(function () {
              seconds -= 1;
              if (el) {
                el.textContent = seconds;
              }
              if (seconds <= 0) {
                clearInterval(timer);
                if (badge) {
                  badge.className = 'badge bg-success';
                  badge.textContent = 'Redirecting to sign in…';
                }
                location.href = '/login';
              }
            }, 1000);
          })();
        </script>
      </div>
    </div>
  </div>
</section>
