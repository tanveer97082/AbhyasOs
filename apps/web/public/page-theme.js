// Static pages open without the SPA; use its saved appearance preference.
(() => {
  try {
    const prefs = JSON.parse(localStorage.getItem('bseb_notes_studio_settings_v1') || '{}');
    const aliases = { navy: 'midnight', light: 'abhyas-light' };
    const preference = prefs.themeMode;
    const theme = preference === 'system'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'abhyas-dark' : 'abhyas-light')
      : aliases[preference] || preference;
    const supported = ['abhyas-light', 'editorial', 'sepia', 'midnight', 'cyber', 'eye-shield'];
    document.documentElement.dataset.theme = supported.includes(theme) ? theme : 'abhyas-dark';
  } catch { /* Storage is optional on public pages. */ }
})();
