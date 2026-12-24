/* ES5 capability notice for ultra-old browsers lacking ES modules (nomodule) */
(function () {
  try {
    if (document.getElementById('abhyasLegacyBanner')) return;
    var bar = document.createElement('div');
    bar.id = 'abhyasLegacyBanner';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'background:#fef3c7;color:#78350f;border-bottom:1px solid #f59e0b;padding:8px 14px;font-size:12.5px;font-weight:600;text-align:center;';
    bar.textContent = 'You are using an older browser/WebView. Please update Chrome or Android System WebView for the best offline and math experience.';
    var body = document.body;
    if (body) body.insertBefore(bar, body.firstChild);
  } catch (e) { /* ignore */ }
})();
