/** Dark / light look of the Settings sheet, saved on the phone. */
export type SettingsMode = 'dark' | 'light';
export const SETTINGS_MODE_STORAGE_KEY = 'ludo_settings_mode';

export function loadSettingsMode(): SettingsMode {
  try {
    return localStorage.getItem(SETTINGS_MODE_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveSettingsMode(mode: SettingsMode): void {
  try {
    localStorage.setItem(SETTINGS_MODE_STORAGE_KEY, mode);
  } catch {}
}
