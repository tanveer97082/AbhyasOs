import type { ThemeMode } from '../types/appTypes';

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(15, 76, 92, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function pickContrastInkForHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? '#06131F' : '#FFFFFF';
}

export interface ThemePresetMeta {
  id: Exclude<ThemeMode, 'system'>;
  icon: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  bgHex: string;
  cardHex: string;
  accentPrimary: string;
  accentSecondary: string;
  statusBarHex: string;
  isLight: boolean;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'abhyas-dark',
    icon: '✦',
    labelEn: 'AbhyasOS Obsidian Dark',
    labelHi: 'AbhyasOS ऑब्सीडियन डार्क',
    shortEn: 'Obsidian',
    shortHi: 'ऑब्सीडियन',
    bgHex: '#09090B',
    cardHex: '#111318',
    accentPrimary: '#2563EB',
    accentSecondary: '#10B981',
    statusBarHex: '#09090B',
    isLight: false,
  },
  {
    id: 'abhyas-light',
    icon: '☀️',
    labelEn: 'AbhyasOS Studio Light',
    labelHi: 'AbhyasOS स्टूडियो लाइट',
    shortEn: 'Studio Light',
    shortHi: 'स्टूडियो लाइट',
    bgHex: '#FFFFFF',
    cardHex: '#F8FAFC',
    accentPrimary: '#2563EB',
    accentSecondary: '#059669',
    statusBarHex: '#FFFFFF',
    isLight: true,
  },
  {
    id: 'editorial',
    icon: '📜',
    labelEn: 'Editorial Paper',
    labelHi: 'एडिटोरियल पेपर',
    shortEn: 'Editorial',
    shortHi: 'एडिटोरियल',
    bgHex: '#FAF8F5',
    cardHex: '#FFFFFF',
    accentPrimary: '#2563EB',
    accentSecondary: '#059669',
    statusBarHex: '#FAF8F5',
    isLight: true,
  },
  {
    id: 'sepia',
    icon: '📖',
    labelEn: 'Warm Sepia',
    labelHi: 'वॉर्म सेपिया',
    shortEn: 'Warm Sepia',
    shortHi: 'वॉर्म सेपिया',
    bgHex: '#F4ECD8',
    cardHex: '#FBF6EA',
    accentPrimary: '#1D4ED8',
    accentSecondary: '#059669',
    statusBarHex: '#F4ECD8',
    isLight: true,
  },
  {
    id: 'midnight',
    icon: '🌑',
    labelEn: 'Midnight Slate',
    labelHi: 'मिडनाइट स्लेट',
    shortEn: 'Midnight',
    shortHi: 'मिडनाइट',
    bgHex: '#0B1120',
    cardHex: '#131C31',
    accentPrimary: '#2563EB',
    accentSecondary: '#10B981',
    statusBarHex: '#0B1120',
    isLight: false,
  },
  {
    id: 'cyber',
    icon: '⚡',
    labelEn: 'Cyber High-Contrast',
    labelHi: 'साइबर हाई-कॉन्ट्रास्ट',
    shortEn: 'Cyber',
    shortHi: 'साइबर',
    bgHex: '#050505',
    cardHex: '#0D0D10',
    accentPrimary: '#FACC15',
    accentSecondary: '#22D3EE',
    statusBarHex: '#050505',
    isLight: false,
  },
  {
    id: 'eye-shield',
    icon: '🛡️',
    labelEn: 'Amber Eye-Shield (Zero-Blue-Light)',
    labelHi: 'एम्बर आई-शील्ड (Zero-Blue-Light)',
    shortEn: 'Eye-Shield',
    shortHi: 'आई-शील्ड',
    bgHex: '#080705',
    cardHex: '#12100C',
    accentPrimary: '#D97706',
    accentSecondary: '#F59E0B',
    statusBarHex: '#080705',
    isLight: false,
  },
];

export function normalizeThemeMode(raw: unknown): ThemeMode {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'abhyas-dark' ||
    clean === 'amoled' ||
    clean === 'forest' ||
    clean === 'dark' ||
    clean === 'high-contrast' ||
    clean === 'high_contrast_dark'
  ) {
    return 'abhyas-dark';
  }
  if (clean === 'cyber') return 'cyber';
  if (clean === 'eye-shield' || clean === 'eye_shield' || clean === 'eyeshield') {
    return 'eye-shield';
  }
  if (clean === 'abhyas-light' || clean === 'light') {
    return 'abhyas-light';
  }
  if (clean === 'navy' || clean === 'midnight') return 'midnight';
  if (clean === 'editorial' || clean === 'sepia' || clean === 'system') {
    return clean;
  }
  return 'abhyas-dark';
}

export function resolveEffectiveThemeId(mode: ThemeMode): Exclude<ThemeMode, 'system'> {
  const norm = normalizeThemeMode(mode);
  if (norm === 'system') {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'abhyas-dark' : 'abhyas-light';
  }
  return norm;
}

export function getThemePresetMeta(mode: ThemeMode): ThemePresetMeta {
  const resolved = resolveEffectiveThemeId(mode);
  return THEME_PRESETS.find((t) => t.id === resolved) || THEME_PRESETS[0];
}
