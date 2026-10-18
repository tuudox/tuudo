import { useSyncExternalStore } from 'react';

export type UiPreferences = { theme: 'light' | 'dark'; hideValues: boolean };
const KEY = 'tuudo.ui-preferences.v1';
const defaults: UiPreferences = { theme: 'light', hideValues: false };
let current = read();
const listeners = new Set<() => void>();

function read(): UiPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (value && typeof value === 'object') {
      const item = value as Partial<UiPreferences>;
      return { theme: item.theme === 'dark' ? 'dark' : 'light', hideValues: item.hideValues === true };
    }
  } catch { /* storage can be disabled in private browsing */ }
  return defaults;
}

function applyTheme(theme: UiPreferences['theme']) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#0c2632' : '#174E69';
}

export function getUiPreferences() { return current; }
export function areValuesHidden() { return current.hideValues; }
export function updateUiPreferences(patch: Partial<UiPreferences>) {
  current = { ...current, ...patch };
  if (patch.theme) applyTheme(current.theme);
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* current session still works */ }
  listeners.forEach(listener => listener());
}
export function useUiPreferences() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    () => current,
    () => defaults,
  );
}

if (typeof document !== 'undefined') applyTheme(current.theme);
