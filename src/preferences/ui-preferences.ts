import { useSyncExternalStore } from 'react';

export type UiAccent = 'gold'|'orange'|'teal'|'violet'|'rose'|'blue';
export const uiAccents: Record<UiAccent,{label:string;light:string;dark:string}> = {
  gold:{label:'Dourado TUUDO',light:'#f2ce63',dark:'#edce79'},orange:{label:'Laranja',light:'#f28b24',dark:'#f6a142'},teal:{label:'Verde-água',light:'#9bd9c6',dark:'#91d3bf'},violet:{label:'Azul mineral',light:'#8bbbc9',dark:'#84b6c2'},rose:{label:'Rosa',light:'#f0b0c1',dark:'#eaa1b7'},blue:{label:'Azul',light:'#a8d1ee',dark:'#a0c9e5'},
};
export type UiPreferences = { theme: 'light' | 'dark'; hideValues: boolean; highContrast: boolean; largeText: boolean; accent:UiAccent; appearanceVersion?: number };
const KEY = 'tuudo.ui-preferences.v1';
const defaults: UiPreferences = { theme: 'dark', hideValues: false, highContrast: false, largeText: false, accent:'teal', appearanceVersion: 4 };
let current = read();
const listeners = new Set<() => void>();

function read(): UiPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (value && typeof value === 'object') {
      const item = value as Partial<UiPreferences>;
      // Keep the established green app accent; orange is reserved for the workout experience.
      const currentAppearance = item.appearanceVersion === 4;
      const previousAccent = item.accent && item.accent in uiAccents ? item.accent : undefined;
      const next: UiPreferences = { theme: item.theme === 'light' && (item.appearanceVersion || 0) >= 2 ? 'light' : 'dark', hideValues: item.hideValues === true, highContrast: item.highContrast === true, largeText: item.largeText === true, accent: currentAppearance ? previousAccent || 'teal' : previousAccent && previousAccent !== 'gold' && previousAccent !== 'orange' ? previousAccent : 'teal', appearanceVersion: 4 };
      if (!currentAppearance) {
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Keep the migrated choice in memory. */ }
      }
      return next;
    }
  } catch { /* storage can be disabled in private browsing */ }
  return defaults;
}

function applyTheme(theme: UiPreferences['theme']) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#0d171f' : '#174E69';
}
function applyAccent(){const colors=uiAccents[current.accent]||uiAccents.teal;const value=current.theme==='dark'?colors.dark:colors.light;document.documentElement.dataset.accent=current.accent;document.documentElement.style.setProperty('--signal',value);document.documentElement.style.setProperty('--app-accent',value);}
function applyAccessibility() {
  document.documentElement.dataset.contrast = current.highContrast ? 'high' : 'standard';
  document.documentElement.dataset.textSize = current.largeText ? 'large' : 'standard';
}

export function getUiPreferences() { return current; }
export function areValuesHidden() { return current.hideValues; }
export function updateUiPreferences(patch: Partial<UiPreferences>) {
  current = { ...current, ...patch };
  if (patch.theme) applyTheme(current.theme);
  if (patch.theme||patch.accent) applyAccent();
  applyAccessibility();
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

if (typeof document !== 'undefined') { applyTheme(current.theme); applyAccent(); applyAccessibility(); }
