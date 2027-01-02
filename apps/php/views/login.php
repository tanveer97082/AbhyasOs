<?php
declare(strict_types=1);

use App\Support\Http;
use App\Support\SessionService;

$next = trim((string) ($_GET['next'] ?? ''));
// Restrict `next` to same-origin relative paths only: reject protocol-relative (//evil.com),
// absolute URLs (http://...), and any scheme. Allow only safe path characters.
if ($next !== '' && (!str_starts_with($next, '/') || str_starts_with($next, '//') || preg_match('#^[a-zA-Z0-9_?=&/\.\-]*$#', $next) !== 1)) {
    $next = '';
}
?>
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-8 col-lg-6">
        <div class="card shadow-sm">
          <div class="card-body p-4 p-sm-5">
            <div class="text-center mb-4">
              <?php if (!empty($siteLogoUrl)): ?>
                <img src="<?= Http::esc($siteLogoUrl) ?>" alt="AbhyasOS" width="40" height="40" class="mb-2 rounded">
              <?php else: ?>
                <span style="width:40px;height:40px;display:inline-block;"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
              <?php endif; ?>
              <h1 class="h4 mb-2">Welcome back</h1>
              <p class="text-body-secondary mb-0">Sign in to your AbhyasOS account</p>
            </div>

            <?php if ($next !== ''): ?>
              <div class="alert alert-info mb-4">
                <small>After signing in, you will be returned to <strong><?= Http::esc($next) ?></strong>.</small>
              </div>
            <?php endif; ?>

            <!-- Google / Firebase sign-in (placeholder; enable via FIREBASE_API_KEY + FIREBASE_AUTH_DOMAIN) -->
            <div class="social-signin mb-4">
              <button type="button" id="loginGoogleBtn" class="btn btn-outline-secondary w-100 mb-2" style="width:100%;" onclick="event.preventDefault(); (window.AbhyasApp?.firebaseSignIn?.() ?? alert('Google Sign-In is a placeholder. Set FIREBASE_API_KEY and FIREBASE_AUTH_DOMAIN in .env to enable Firebase authentication.'));">
                <span style="display:inline-flex; align-items:center; gap:8px; width:100%; justify-content:center;">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="display:block;">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.36-1.36-.36-2.09 0-.72.14-1.43.36-2.09H2.18v2.84c1.21 1.43 3.01 2.34 5.06 2.34 1.58 0 3.07-.54 4.16-1.49l1.9 1.85c-1.72 1.37-3.86 2.14-6.2 2.14z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06 .57 4.16 1.49l1.9-1.85C16.5 3.36 14.29 2 12 2 7.7 2 3.99 4.47 2.18 7.09H5.84c1.03-1.13 2.49-1.82 4.16-1.82z"/>
                  </svg>
                  <span>Continue with Google</span>
                </span>
              </button>
              <p class="muted small text-center mb-0">or sign in with email below</p>
            </div>

            <hr class="mb-4" style="border:none; border-top:1px solid var(--border-subtle, #e2e8f0);">

            <form id="loginForm" class="needs-validation was-validated" novalidate>
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <input type="hidden" name="next" value="<?= Http::esc($next) ?>">

              <div class="mb-3">
                <label class="form-label required" for="loginEmail">Email address</label>
                <input type="email" class="form-control" id="loginEmail" name="email" placeholder="student@example.com" autocomplete="username" required>
                <div class="invalid-feedback">Please enter a valid email address.</div>
              </div>

              <div class="mb-3">
                <div class="d-flex justify-content-between align-items-center">
                  <label class="form-label" for="loginPassword">Password</label>
                  <a class="small text-decoration-underline" href="/api/auth/password-reset-request">Forgot password?</a>
                </div>
                <div class="input-group has-validation">
                  <input type="password" class="form-control" id="loginPassword" name="password" placeholder="Minimum 8 characters" autocomplete="current-password" required>
                  <span class="input-group-text border-0" style="background:transparent;">
                    <button type="button" class="btn btn-link text-body-secondary p-0" id="loginPasswordToggle" aria-label="Toggle password visibility" aria-pressed="false">
                      <i class="bi bi-eye"></i>
                    </button>
                  </span>
                </div>
                <div class="invalid-feedback">Please enter your password.</div>
              </div>

              <div class="mb-4 form-check">
                <input type="checkbox" class="form-check-input" id="loginRemember" name="remember">
                <label class="form-check-label" for="loginRemember">Remember me</label>
              </div>

              <button type="submit" id="loginSubmitBtn" class="btn btn-primary w-100 mb-3">Sign In</button>

              <p class="text-body-secondary text-center small mb-0">
                Don't have an account?
                <a href="/signup<?= $next !== '' ? '?next=' . rawurlencode($next) : '' ?>" class="text-decoration-underline">Sign up</a>
              </p>
            </form>

            <div id="loginStatus" class="alert alert-secondary mt-3" role="status" aria-live="polite" hidden></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<script>
(function () {
  var form = document.getElementById('loginForm');
  var status = document.getElementById('loginStatus');
  var submitBtn = document.getElementById('loginSubmitBtn');
  var nextInput = form.querySelector('input[name="next"]');

  // Carry over a ?next URL stored by the session-expired page.
  var storedNext = null;
  try { storedNext = sessionStorage.getItem('abhyas_next_url'); } catch (e) {}
  if (nextInput && storedNext && String(storedNext).startsWith('/')) {
    nextInput.value = storedNext;
  }

  function show(msg, kind) {
    if (!status) return;
    status.textContent = msg;
    status.className = 'alert alert-' + kind + ' mt-3';
    status.hidden = msg === '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) {
      e.stopPropagation();
      form.classList.add('was-validated');
      show('Please fill in the required fields.', 'danger');
      return;
    }
    show('', 'secondary');
    var fd = new FormData(form);
    var csrfInput = form.querySelector('input[name="csrf_token"]');
    var payload = {
      email: fd.get('email'),
      password: fd.get('password'),
      csrf_token: csrfInput ? csrfInput.value : ''
    };
    if (submitBtn) submitBtn.disabled = true;
    fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, json: j }; });
    }).then(function (res) {
      if (res.ok && res.json && res.json.ok) {
        var target = <?= json_encode($next) ?>;
        var stored = null;
        try { stored = sessionStorage.getItem('abhyas_next_url'); } catch (e) {}
        var goto = (stored && String(stored).startsWith('/'))
          ? stored
          : (target && String(target).startsWith('/') ? target : '/dashboard');
        try { sessionStorage.removeItem('abhyas_next_url'); } catch (e) {}
        show('Signed in. Redirecting…', 'success');
        location.href = goto;
      } else {
        show(res.json && res.json.error ? res.json.error : 'Sign in failed. Please try again.', 'danger');
      }
    }).catch(function () {
      show('Sign in failed. Please refresh and try again.', 'danger');
    }).finally(function () {
      if (submitBtn) submitBtn.disabled = false;
    });
  });

  var toggle = document.getElementById('loginPasswordToggle');
  var passwordInput = document.getElementById('loginPassword');
  if (toggle && passwordInput) {
    toggle.addEventListener('click', function () {
      var showing = passwordInput.type === 'text';
      passwordInput.type = showing ? 'password' : 'text';
      toggle.innerHTML = showing ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
      toggle.setAttribute('aria-pressed', String(!showing));
    });
  }
})();
</script>
