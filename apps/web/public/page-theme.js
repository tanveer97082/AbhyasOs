// Static pages open without the SPA; they share the app's saved appearance
// preferences (Dark/Light theme + Eye Shield layer) so everything stays in sync.
(() => {
  const STORAGE_KEY = 'bseb_notes_studio_settings_v1';
  const EYE_SHIELD_KEY = 'abhyas_eye_shield';
  const aliases = { navy: 'midnight', light: 'abhyas-light' };
  const supported = ['abhyas-light', 'editorial', 'sepia', 'midnight', 'cyber', 'eye-shield', 'abhyas-dark'];
  const lightThemes = ['abhyas-light', 'editorial', 'sepia'];

  const readSettings = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    } catch {
      return {};
    }
  };

  const resolveTheme = () => {
    const preference = readSettings().themeMode;
    const theme = preference === 'system'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'abhyas-dark' : 'abhyas-light')
      : aliases[preference] || preference;
    return supported.includes(theme) ? theme : 'abhyas-dark';
  };

  const isLight = (theme) => lightThemes.includes(theme);

  const syncThemeToggle = () => {
    const light = isLight(document.documentElement.dataset.theme || 'abhyas-dark');
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(light));
      const thumb = btn.querySelector('.site-theme-thumb');
      const label = btn.querySelector('.site-theme-label');
      if (thumb) thumb.textContent = light ? '☀️' : '🌙';
      if (label) label.textContent = light ? 'Light' : 'Dark';
    });
  };

  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    syncThemeToggle();
  };

  const persistTheme = (theme) => {
    try {
      const settings = readSettings();
      settings.themeMode = theme;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch { /* Storage is optional on public pages. */ }
  };

  const readEyeShield = () => {
    try {
      return localStorage.getItem(EYE_SHIELD_KEY) === '1';
    } catch {
      return false;
    }
  };

  // Eye Shield is a warm overlay on top of the active theme — it never switches Dark/Light.
  const applyEyeShield = (on) => {
    document.documentElement.classList.toggle('eye-shield-active', on);
    document.querySelectorAll('[data-eye-shield]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(on));
    });
  };

  applyTheme(resolveTheme());
  applyEyeShield(readEyeShield());

  document.addEventListener('DOMContentLoaded', () => {
    syncThemeToggle();
    applyEyeShield(readEyeShield());
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = isLight(document.documentElement.dataset.theme) ? 'abhyas-dark' : 'abhyas-light';
        applyTheme(next);
        persistTheme(next);
      });
    });
    document.querySelectorAll('[data-eye-shield]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const on = !document.documentElement.classList.contains('eye-shield-active');
        applyEyeShield(on);
        try {
          localStorage.setItem(EYE_SHIELD_KEY, on ? '1' : '0');
        } catch { /* Storage is optional. */ }
      });
    });
    // Live sync: when the app (or another tab) changes a preference, follow it.
    window.addEventListener('storage', (ev) => {
      if (ev.key === EYE_SHIELD_KEY) {
        applyEyeShield(ev.newValue === '1');
        return;
      }
      if (ev.key && ev.key !== STORAGE_KEY) return;
      applyTheme(resolveTheme());
    });
  });
})();
