import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** Look of the whole game (Settings > Appearance), saved on the phone. The colours live in index.css. */
export const UI_MODES = ['blue', 'dark', 'light'] as const;
export type UiMode = (typeof UI_MODES)[number];
export const UI_MODE_STORAGE_KEY = 'ludo_ui_mode';
/** Before the whole game followed the look, only the Settings sheet had one ('dark' or 'light'). */
export const OLD_SETTINGS_MODE_KEY = 'ludo_settings_mode';

export function loadUiMode(): UiMode {
  try {
    const saved = localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (UI_MODES.some(m => m === saved)) return saved as UiMode;
    return localStorage.getItem(OLD_SETTINGS_MODE_KEY) === 'light' ? 'light' : 'blue';
  } catch {
    return 'blue';
  }
}

let currentMode: UiMode = 'blue';
let splashOpen = true;

/** Phone clock / battery icons: dark ones on the Light page, white ones elsewhere (the splash is always dark). */
export const systemBarsStyle = (mode: UiMode, onSplash: boolean): SystemBarsStyle =>
  mode === 'light' && !onSplash ? SystemBarsStyle.Light : SystemBarsStyle.Dark;

function syncSystemBars(): void {
  if (!Capacitor.isNativePlatform()) return;
  SystemBars.setStyle({ style: systemBarsStyle(currentMode, splashOpen) }).catch(() => {});
}

/** Tells the system bars whether the splash screen is showing. */
export function setSplashOpen(open: boolean): void {
  splashOpen = open;
  syncSystemBars();
}

/** Puts the look on <html>, where index.css picks it up, and matches the phone's system bars. */
export function applyUiMode(mode: UiMode): void {
  currentMode = mode;
  document.documentElement.dataset.uiMode = mode;
  syncSystemBars();
}

export function saveUiMode(mode: UiMode): void {
  try {
    localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
  } catch {}
  applyUiMode(mode);
}
