import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'signature' | 'dark';
/** `swatch` is the small square on the switch, `page` colours the phone's browser bar. */
export const THEMES: { id: Theme; label: string; page: string }[] = [
  { id: 'light', label: 'Light', page: '#FFFFFF' },
  { id: 'signature', label: 'Signature', page: '#0044CC' },
  { id: 'dark', label: 'Dark', page: '#0A0A0A' },
];

const KEY = 'theme';
const root = document.documentElement;
const listeners = new Set<() => void>();
// index.html sets data-theme before the page appears, so the saved theme never flashes.
const current = () => (THEMES.find((t) => t.id === root.dataset.theme)?.id ?? 'signature');

const apply = (theme: Theme) => {
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES.find((t) => t.id === theme)!.page);
  listeners.forEach((l) => l());
};

export const setTheme = (theme: Theme) => {
  apply(theme);
  try { localStorage.setItem(KEY, theme); } catch { /* storage blocked: the choice lasts until the page closes */ }
};

// Keep other open tabs of the site in step.
window.addEventListener('storage', (e) => { if (e.key === KEY && THEMES.some((t) => t.id === e.newValue)) apply(e.newValue as Theme); });

export const useTheme = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, current);
