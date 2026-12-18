import type { ThemeId } from './types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  desc: string;
  previewBg: string;
  previewCard: string;
  previewText: string;
  dark: boolean;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'auto',
    name: 'Otomatis',
    desc: 'Ikuti mode terang / gelap perangkat',
    previewBg: '#f3f0ff',
    previewCard: '#ffffff',
    previewText: '#241f45',
    dark: false,
  },
  {
    id: 'ios',
    name: 'iOS',
    desc: 'Bersih khas Apple dengan bilah buram lembut',
    previewBg: '#f2f2f7',
    previewCard: '#ffffff',
    previewText: '#1c1c1e',
    dark: false,
  },
  {
    id: 'win7',
    name: 'Windows 7 Aero',
    desc: 'Kaca bening biru langit dengan kilau klasik',
    previewBg: '#d8eafb',
    previewCard: 'rgba(255,255,255,0.82)',
    previewText: '#10253f',
    dark: false,
  },
  {
    id: 'pastel',
    name: 'Pastel',
    desc: 'Nuansa hangat lembut yang ramah di mata',
    previewBg: '#fdf6f0',
    previewCard: '#ffffff',
    previewText: '#3a2d36',
    dark: false,
  },
  {
    id: 'glass',
    name: 'Glass',
    desc: 'Kaca buram transparan dengan kedalaman halus',
    previewBg: '#e4ecf7',
    previewCard: 'rgba(255,255,255,0.62)',
    previewText: '#182235',
    dark: false,
  },
  {
    id: 'clay',
    name: 'Clay',
    desc: 'Permukaan empuk 3D dengan bayangan lembut',
    previewBg: '#eaeef5',
    previewCard: '#f4f7fc',
    previewText: '#262d3d',
    dark: false,
  },
  {
    id: 'bento',
    name: 'Bento',
    desc: 'Kotak modular tegas dengan garis kontras tinggi',
    previewBg: '#f4f4f5',
    previewCard: '#ffffff',
    previewText: '#111827',
    dark: false,
  },
  {
    id: 'aurora',
    name: 'Aurora',
    desc: 'Mode malam gelap dengan pendar cahaya kutub',
    previewBg: '#070b14',
    previewCard: '#11192c',
    previewText: '#f1f5f9',
    dark: true,
  },
];

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Ungu Dompetku', hex: '#6c4de6' },
  { name: 'Biru Laut', hex: '#0284c7' },
  { name: 'Hijau Zamrud', hex: '#059669' },
  { name: 'Merah Delima', hex: '#e11d48' },
  { name: 'Oranye Senja', hex: '#d97706' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Pink Rose', hex: '#db2777' },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function getContrastColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68 ? '#111827' : '#ffffff';
}

export function applyTheme(theme: ThemeId, accent: string): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);

  const isSysDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'aurora' || (theme === 'auto' && isSysDark);
  root.classList.toggle('dark', isDark);

  const safeAccent = /^#[0-9a-fA-F]{3,6}$/.test(accent) ? accent : '#6c4de6';
  const { r, g, b } = hexToRgb(safeAccent);
  root.style.setProperty('--ac', safeAccent);
  root.style.setProperty('--ac-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--ac-soft', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.2 : 0.12})`);
  root.style.setProperty('--ac-tx', getContrastColor(safeAccent));
}
