// CBT/Test tab storage helpers extracted from src/main.ts as part of the
// god-file split. Pure storage functions: read/write localStorage only.
export const CBT_EXAM_THEME_KEY = 'bseb_cbt_exam_theme_v1';

export function loadCbtExamTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(CBT_EXAM_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  const docTheme =
    typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') || '' : '';
  return [
    'abhyas-dark',
    'amoled',
    'dark',
    'midnight',
    'cyber',
    'navy',
    'forest',
    'high-contrast',
  ].includes(docTheme) ? 'dark' : 'light';
}

export function saveCbtExamTheme(mode: 'light' | 'dark'): void {
  try {
    localStorage.setItem(CBT_EXAM_THEME_KEY, mode);
  } catch {
    // ignore storage errors
  }
}
