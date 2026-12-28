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

/** Puts the look on <html>, where index.css picks it up. */
export function applyUiMode(mode: UiMode): void {
  document.documentElement.dataset.uiMode = mode;
}

export function saveUiMode(mode: UiMode): void {
  try {
    localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
  } catch {}
  applyUiMode(mode);
}
