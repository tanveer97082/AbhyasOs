<?php
declare(strict_types=1);

use App\Support\Http;
use App\Support\SessionService;
use App\Support\Catalog;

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
              <span style="width:40px;height:40px;display:inline-block;"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
              <h1 class="h4 mb-2">Create your account</h1>
              <p class="text-body-secondary mb-0">Join AbhyasOS and start learning today.</p>
            </div>

            <?php if ($next !== ''): ?>
              <div class="alert alert-info mb-4">
                <small>After signing up, you will be returned to <strong><?= Http::esc($next) ?></strong>.</small>
              </div>
            <?php endif; ?>

            <form id="signupForm" class="needs-validation was-validated" novalidate>
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <input type="hidden" name="next" value="<?= Http::esc($next) ?>">

              <div class="mb-3">
                <label class="form-label required" for="signupName">Full name</label>
                <input type="text" class="form-control" id="signupName" name="name" placeholder="e.g. Aarav Kumar" autocomplete="name" required maxlength="120">
                <div class="invalid-feedback">Please enter your full name (2-120 characters).</div>
              </div>

              <div class="mb-3">
                <label class="form-label required" for="signupEmail">Email address</label>
                <input type="email" class="form-control" id="signupEmail" name="email" placeholder="student@example.com" autocomplete="username email" required maxlength="190">
                <div class="invalid-feedback">Please enter a valid email address.</div>
              </div>

              <div class="mb-3">
                <label class="form-label required" for="signupPassword">Password</label>
                <input type="password" class="form-control" id="signupPassword" name="password" placeholder="Minimum 8 characters" autocomplete="new-password" required minlength="8" maxlength="128">
                <div class="invalid-feedback">Password must be at least 8 characters.</div>
              </div>

              <div class="mb-3">
                <label class="form-label required" for="signupConfirmPassword">Confirm password</label>
                <input type="password" class="form-control" id="signupConfirmPassword" name="confirm_password" placeholder="Type your password again" autocomplete="new-password" required minlength="8">
                <div class="invalid-feedback">Passwords do not match.</div>
              </div>

              <div class="row mb-4">
                <div class="col-md-4">
                  <label class="form-label required" for="signupClass">Class</label>
                  <select class="form-select" id="signupClass" name="class" required>
                    <option value="">Select your class</option>
                    <?php foreach (Catalog::all() as $cls): ?>
                      <option value="<?= Http::esc($cls['id']) ?>"><?= Http::esc($cls['label']) ?></option>
                    <?php endforeach; ?>
                  </select>
                  <div class="invalid-feedback">Please select a class.</div>
                </div>
                <div class="col-md-4">
                  <label class="form-label required" for="signupBoard">Board</label>
                  <select class="form-select" id="signupBoard" name="board" required>
                    <option value="">Select board</option>
                    <option value="bseb">Bihar School Examination Board (BSEB)</option>
                    <option value="cbse">Central Board of Secondary Education (CBSE)</option>
                  </select>
                  <div class="invalid-feedback">Please select a board.</div>
                </div>
                <div class="col-md-4">
                  <label class="form-label required" for="signupMedium">Medium</label>
                  <select class="form-select" id="signupMedium" name="medium" required>
                    <option value="hi">Hindi (HI)</option>
                    <option value="en">English (EN)</option>
                  </select>
                  <div class="invalid-feedback">Please select a medium.</div>
                </div>
              </div>

              <button type="submit" id="signupSubmitBtn" class="btn btn-primary w-100 mb-3">Create Account</button>

              <p class="text-body-secondary text-center small mb-0">
                Already have an account?
                <a href="/login<?= $next !== '' ? '?next=' . rawurlencode($next) : '' ?>" class="text-decoration-underline">Sign in</a>
              </p>
            </form>

            <div id="signupStatus" class="alert alert-secondary mt-3" role="status" aria-live="polite" hidden></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<script>
(function () {
  var form = document.getElementById('signupForm');
  var status = document.getElementById('signupStatus');
  var submitBtn = document.getElementById('signupSubmitBtn');
  var nextInput = form.querySelector('input[name="next"]');

  // Carry over a ?next URL stored by the session-expired page.
  var storedNext = null;
  try { storedNext = sessionStorage.getItem('abhyas_next_url'); } catch (e) {}
  if (nextInput && storedNext && String(storedNext).startsWith('/')) {
    nextInput.value = storedNext;
  }

  var pwd = document.getElementById('signupPassword');
  var cpwd = document.getElementById('signupConfirmPassword');
  if (pwd && cpwd) {
    function matchValidity() {
      cpwd.setCustomValidity(pwd.value !== cpwd.value ? 'Passwords do not match.' : '');
    }
    pwd.addEventListener('input', matchValidity);
    cpwd.addEventListener('input', matchValidity);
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
      show('Please fill in all required fields correctly.', 'danger');
      return;
    }
    show('', 'secondary');
    var fd = new FormData(form);
    var csrfInput = form.querySelector('input[name="csrf_token"]');
    var payload = {
      name: fd.get('name'),
      email: fd.get('email'),
      password: fd.get('password'),
      class: fd.get('class'),
      board: fd.get('board'),
      medium: fd.get('medium'),
      csrf_token: csrfInput ? csrfInput.value : ''
    };
    if (submitBtn) submitBtn.disabled = true;
    fetch('/api/auth/register', {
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
        show('Account created. Redirecting…', 'success');
        location.href = goto;
      } else {
        show(res.json && res.json.error ? res.json.error : 'Signup failed. Please try again.', 'danger');
      }
    }).catch(function () {
      show('Signup failed. Please refresh and try again.', 'danger');
    }).finally(function () {
      if (submitBtn) submitBtn.disabled = false;
    });
  });
})();
</script>
