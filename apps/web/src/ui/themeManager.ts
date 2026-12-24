import type { NativeAndroidBridge } from '../services/nativeBridge';
import type { ThemeMode } from '@shared/types/appTypes';
import {
  hexToRgba,
  pickContrastInkForHex,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
} from '@shared/utils/themeRegistry';

export function syncThemeWithNativeAndroid(
  themeId: string,
  statusBarHex: string,
  isLightTheme: boolean,
): void {
  try {
    const win = window as unknown as {
      AndroidBridge?: NativeAndroidBridge;
      NativeBridge?: NativeAndroidBridge;
    };
    const bridge = win.AndroidBridge || win.NativeBridge;
    if (!bridge) return;
    if (typeof bridge.syncAppTheme === 'function') {
      bridge.syncAppTheme(themeId, statusBarHex, isLightTheme);
    } else if (themeId && typeof bridge.setThemeMode === 'function') {
      bridge.setThemeMode(themeId);
    }
  } catch {
    // ignore outside Android WebView
  }
}

export function applyDocumentTheme(
  mode: ThemeMode,
  accentHex = '',
  uiScale = 1,
  notifyNative = true,
): void {
  const normMode = normalizeThemeMode(mode);
  const resolved = resolveEffectiveThemeId(normMode);
  const preset = getThemePresetMeta(resolved);
  const root = document.documentElement;
  const body = document.body;
  const isDarkTheme = !preset.isLight;
  root.setAttribute('data-theme', resolved);
  root.style.colorScheme = isDarkTheme ? 'dark' : 'light';
  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = preset.statusBarHex;
  if (body) {
    body.setAttribute('data-theme', resolved);
    body.classList.remove(
      'theme-abhyas-dark',
      'theme-abhyas-light',
      'theme-editorial',
      'theme-light',
      'theme-sepia',
      'theme-midnight',
      'theme-amoled',
      'theme-cyber',
      'theme-eye-shield',
      'dark',
      'light',
    );
    body.classList.add(`theme-${resolved}`, isDarkTheme ? 'dark' : 'light');
  }
  if (accentHex && /^#[0-9a-fA-F]{6}$/.test(accentHex)) {
    root.style.setProperty('--brand', accentHex);
    root.style.setProperty('--brand-dark', accentHex);
    root.style.setProperty('--accent-primary', accentHex);
    root.style.setProperty('--brand-soft', hexToRgba(accentHex, isDarkTheme ? 0.22 : 0.12));
    root.style.setProperty('--badge-bg', hexToRgba(accentHex, isDarkTheme ? 0.22 : 0.12));
    root.style.setProperty('--brand-ink', pickContrastInkForHex(accentHex));
  } else {
    root.style.removeProperty('--brand');
    root.style.removeProperty('--brand-dark');
    root.style.removeProperty('--accent-primary');
    root.style.removeProperty('--brand-soft');
    root.style.removeProperty('--badge-bg');
    root.style.removeProperty('--brand-ink');
  }
  const safeScale = [0.9, 1, 1.12, 1.25].includes(uiScale) ? uiScale : 1;
  root.style.setProperty('--ui-scale', String(safeScale));
  root.style.fontSize = `${Math.round(16 * safeScale * 100) / 100}px`;
  if (notifyNative) {
    syncThemeWithNativeAndroid(normMode, preset.statusBarHex, preset.isLight);
  }
}

export function applyCbtExamThemeInPlace(
  mode: 'light' | 'dark',
  uiFn: (_en: string, _hi: string) => string,
  notifyNative = true,
): void {
  if (typeof document === 'undefined') return;
  document.body.setAttribute('data-exam-theme', mode);
  document
    .querySelectorAll<HTMLElement>('.cbt-exam-shell, .cbt-palette-backdrop, .cbt-submit-modal-backdrop')
    .forEach((el) => {
      el.setAttribute('data-exam-theme', mode);
    });
  const btn = document.getElementById('btnToggleCbtExamTheme');
  if (btn) {
    const isDark = mode === 'dark';
    btn.classList.toggle('is-dark', isDark);
    btn.classList.toggle('is-light', !isDark);
    btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    btn.setAttribute(
      'title',
      isDark
        ? uiFn('Switch to White Exam Paper', 'व्हाइट पेपर मोड पर बदलें')
        : uiFn('Switch to Dark AMOLED Exam Mode', 'डार्क AMOLED मोड पर बदलें'),
    );
    btn.setAttribute(
      'aria-label',
      isDark
        ? uiFn('Switch to White Exam Paper Theme', 'श्वेत परीक्षा पेपर थीम पर बदलें')
        : uiFn('Switch to Dark AMOLED Exam Theme', 'डार्क AMOLED परीक्षा थीम पर बदलें'),
    );
    const ico = btn.querySelector('.cbt-theme-ico');
    const lbl = btn.querySelector('.cbt-theme-lbl');
    if (ico) ico.textContent = isDark ? '☀️' : '🌙';
    if (lbl) lbl.textContent = isDark ? uiFn('White', 'श्वेत') : uiFn('Dark', 'डार्क');
  }
  if (notifyNative) {
    const isDark = mode === 'dark';
    syncThemeWithNativeAndroid('', isDark ? '#000000' : '#FFFFFF', !isDark);
  }
}
