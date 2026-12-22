// 深淺色主題（C-09）：預設跟隨系統，可手動切換（auto → light → dark），偏好存在 five.theme。
import { loadPref, storePref } from '../storage';

type Theme = 'auto' | 'light' | 'dark';
const KEY = 'five.theme';

export function applyTheme(t: Theme): void {
  const root = document.documentElement;
  if (t === 'auto') delete root.dataset.theme;
  else root.dataset.theme = t;
}

export function currentTheme(): Theme {
  const t = loadPref(KEY, 'auto');
  return t === 'light' || t === 'dark' ? t : 'auto';
}

export function cycleTheme(): Theme {
  const order: Theme[] = ['auto', 'light', 'dark'];
  const next = order[(order.indexOf(currentTheme()) + 1) % order.length];
  applyTheme(next);
  storePref(KEY, next);
  return next;
}

export function initTheme(): void {
  applyTheme(currentTheme());
}
