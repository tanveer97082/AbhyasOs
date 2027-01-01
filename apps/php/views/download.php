<?php
declare(strict_types=1);

use App\Support\Http;
?>
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-8 col-lg-6">
        <!-- App identity -->
        <div class="card mb-4 text-center">
          <div class="card-body py-4">
            <img src="/favicon.svg" alt="AbhyasOS" width="80" height="80" class="mb-3 rounded" loading="lazy">
            <h1 class="card-title">AbhyasOS for Android</h1>
            <p class="card-text text-body-secondary">Class 6–12 BSEB/CBSE + NEET/JEE study app — offline notes, CBT mocks, flashcards, and team rooms.</p>
          </div>
        </div>

        <!-- Version info row (populated from /api/apk/update) -->
        <div class="row g-3 mb-4 text-center">
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Version</div>
                <div class="fw-bold" id="dlVersion">
                  <span class="loading-spinner" id="dlVersionLoader">Loading…</span>
                  <span class="text-muted" id="dlVersionError" hidden>Error</span>
                </div>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Size</div>
                <div class="fw-bold" id="dlSize">—</div>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Checksum (SHA-256)</div>
                <div class="d-flex align-items-center justify-content-center gap-2 fw-bold small" id="dlSha256Row">
                  <span id="dlSha256">—</span>
                  <button type="button" id="dlCopyShaBtn" class="btn btn-outline-secondary btn-sm" title="Copy checksum to clipboard">
                    <i class="bi bi-copy"></i>
                  </button>
                </div>
                <div id="dlCopyToast" class="toast position-absolute top-0 end-0 mt-2 me-2" hidden>
                  <div class="toast-body text-success fw-bold">Checksum copied</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Download button -->
        <div class="d-grid mb-4">
          <a id="dlBtn" class="btn btn-success btn-lg" href="#" target="_blank" rel="noopener noreferrer" disabled>
            Download APK
          </a>
        </div>
        <!-- Download progress bar (shown during download) -->
        <div id="dlProgressWrap" class="mb-4" hidden>
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="small text-body-secondary" id="dlProgressLabel">Downloading APK…</span>
            <span class="small fw-bold" id="dlProgressPct">0%</span>
          </div>
          <div class="progress" style="height:10px;">
            <div id="dlProgressBar" class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" style="width:0%;" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
          </div>
        </div>
        <div class="d-grid mb-4">
          <a class="btn btn-outline-primary" href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer">
            <i class="bi bi-github me-1"></i>View all releases on GitHub
          </a>
        </div>

        <!-- Installation instructions (collapsible) -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <button class="btn btn-link text-body-secondary" type="button" data-bs-toggle="collapse" data-bs-target="#dlInstall" aria-expanded="false" aria-controls="dlInstall">
                How to install
              </button>
            </h5>
          </div>
          <div class="collapse" id="dlInstall">
            <div class="card-body">
              <ol class="mb-0 small">
                <li>Tap "Download APK" above to save the file.</li>
                <li>If prompted, allow "Install unknown apps" for your browser.</li>
                <li>Open the downloaded file and tap <strong>Install</strong>.</li>
                <li>Open AbhyasOS — no account required; sign in to sync your progress.</li>
              </ol>
            </div>
          </div>
        </div>

        <!-- Release notes / "What's new" collapsible -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <button class="btn btn-link text-body-secondary" type="button" data-bs-toggle="collapse" data-bs-target="#dlWhatsNew" aria-expanded="false" aria-controls="dlWhatsNew">
                What's new (release notes)
              </button>
            </h5>
          </div>
          <div class="collapse" id="dlWhatsNew">
            <div class="card-body">
              <div id="dlWhatsNewContent" class="small text-body-secondary">
                <p class="text-muted">Loading release notes…</p>
              </div>
              <div class="mt-3 d-grid">
                <a id="dlReleaseNotes" class="btn btn-outline-secondary w-100" href="#" target="_blank" rel="noopener noreferrer" hidden>
                  <i class="bi bi-file-earmark-text me-1"></i>Read full release notes on GitHub
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- Report issue -->
        <div class="d-grid mb-4">
          <a class="btn btn-outline-danger w-100" href="https://github.com/abhyasos/abhyasos/issues/new/choose" target="_blank" rel="noopener noreferrer">
            <i class="bi bi-bug me-1"></i>Report issue
          </a>
        </div>

        <!-- API error state -->
        <div id="dlApiError" class="alert alert-danger text-center mb-4" hidden role="alert">
          <i class="bi bi-exclamation-triangle me-2"></i>
          Could not load version info from the server. Using default download link.
        </div>
      </div>
    </div>
  </div>
</section>

<script>
  (function () {
    var dlVersion = document.getElementById('dlVersion');
    var dlVersionLoader = document.getElementById('dlVersionLoader');
    var dlVersionError = document.getElementById('dlVersionError');
    var dlSize = document.getElementById('dlSize');
    var dlSha256 = document.getElementById('dlSha256');
    var dlSha256Row = document.getElementById('dlSha256Row');
    var dlBtn = document.getElementById('dlBtn');
    var dlReleaseNotes = document.getElementById('dlReleaseNotes');
    var dlWhatsNewContent = document.getElementById('dlWhatsNewContent');
    var dlApiError = document.getElementById('dlApiError');
    var dlCopyShaBtn = document.getElementById('dlCopyShaBtn');
    var dlCopyToast = document.getElementById('dlCopyToast');
    var dlProgressWrap = document.getElementById('dlProgressWrap');
    var dlProgressBar = document.getElementById('dlProgressBar');
    var dlProgressPct = document.getElementById('dlProgressPct');
    var dlProgressLabel = document.getElementById('dlProgressLabel');
    if (!dlBtn) return;

    // Show error state if API fails.
    function showError() {
      if (dlVersionLoader) dlVersionLoader.hidden = true;
      if (dlVersionError) dlVersionError.hidden = false;
      if (dlApiError) dlApiError.hidden = false;
      // Keep download button usable with default GitHub releases link.
      dlBtn.disabled = false;
      dlBtn.href = 'https://github.com/abhyasos/abhyasos/releases/latest';
      dlBtn.removeAttribute('target');
      dlBtn.setAttribute('target', '_blank');
    }

    fetch('/api/apk/update', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data || typeof data !== 'object') throw new Error('Invalid response');
        if (dlVersionLoader) dlVersionLoader.hidden = true;
        if (data.version && dlVersion) dlVersion.textContent = data.version;
        if (data.sizeBytes && dlSize) dlSize.textContent = (data.sizeBytes / 1048576).toFixed(2) + ' MB';
        if (data.sha256 && dlSha256) dlSha256.textContent = data.sha256;
        if (data.apkUrl) {
          dlBtn.disabled = false;
          dlBtn.href = data.apkUrl;
          dlBtn.removeAttribute('target');
          dlBtn.setAttribute('target', '_blank');
        }
        if (data.releaseNotesUrl && dlReleaseNotes) {
          dlReleaseNotes.href = data.releaseNotesUrl;
          dlReleaseNotes.hidden = false;
        }
        // Fetch release notes body for the "What's new" section.
        if (data.releaseNotesUrl) {
          fetch(data.releaseNotesUrl, { headers: { Accept: 'application/vnd.github+json' } })
            .then(function (r) { return r.ok ? r.text() : ''; })
            .then(function (html) {
              if (!html || !dlWhatsNewContent) return;
              // Strip tags crudely and take first ~600 chars of body text.
              var text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
              if (text) {
                dlWhatsNewContent.innerHTML = '<p class="mb-0">' + text.substring(0, 600) + (text.length > 600 ? '…' : '') + '</p>';
              }
            })
            .catch(function () {
              if (dlWhatsNewContent) dlWhatsNewContent.innerHTML = '<p class="text-muted small">Release notes unavailable.</p>';
            });
        }
      })
      .catch(function () {
        showError();
        if (dlWhatsNewContent) dlWhatsNewContent.innerHTML = '<p class="text-muted small">Release notes unavailable.</p>';
      });

    // Copy checksum to clipboard.
    if (dlCopyShaBtn && dlSha256) {
      dlCopyShaBtn.addEventListener('click', function () {
        var val = dlSha256.textContent.trim();
        if (!val || val === '—') return;
        navigator.clipboard.writeText(val).then(function () {
          if (dlCopyToast) {
            dlCopyToast.hidden = false;
            var toast = new bootstrap.Toast(dlCopyToast, { delay: 2000 });
            toast.show();
          }
        });
      });
    }

    // Simulated download progress bar when the download link is clicked.
    dlBtn.addEventListener('click', function () {
      if (dlBtn.hasAttribute('disabled') || dlBtn.disabled) return;
      if (dlProgressWrap) dlProgressWrap.hidden = false;
      var pct = 0;
      var interval = setInterval(function () {
        pct += Math.random() * 12;
        if (pct >= 95) { pct = 95; clearInterval(interval); }
        if (dlProgressBar) {
          dlProgressBar.style.width = pct + '%';
          dlProgressBar.setAttribute('aria-valuenow', pct);
        }
        if (dlProgressPct) dlProgressPct.textContent = Math.round(pct) + '%';
        if (dlProgressLabel && pct >= 95) dlProgressLabel.textContent = 'Download starting…';
      }, 300);
    });
  })();
</script>