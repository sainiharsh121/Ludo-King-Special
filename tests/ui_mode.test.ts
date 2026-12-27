import assert from 'node:assert';
import fs from 'node:fs';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
const { loadSettingsMode, saveSettingsMode, SETTINGS_MODE_STORAGE_KEY } = await import('../src/utils/uiMode');

console.log('--- TEST SUITE: Settings dark / light mode ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

check(SETTINGS_MODE_STORAGE_KEY === 'ludo_settings_mode', 'mode is saved under ludo_settings_mode');
check(loadSettingsMode() === 'dark', 'settings start in dark mode');
saveSettingsMode('light');
check(loadSettingsMode() === 'light', 'light mode is remembered');
store.set(SETTINGS_MODE_STORAGE_KEY, 'purple');
check(loadSettingsMode() === 'dark', 'an unknown saved value falls back to dark');

const modal = fs.readFileSync('src/components/SetupModal.tsx', 'utf8');
check(/<BottomSheet/.test(modal), 'settings open as a bottom sheet, not full screen');
check(!/amber-|orange-|rose-|from-amber/.test(modal), 'settings use no orange / amber / rose colours');
check(/settings-light/.test(modal) && /settings-dark/.test(modal), 'settings support dark and light mode');
const css = fs.readFileSync('src/index.css', 'utf8');
check(/\.settings-light\s*\{/.test(css) && /\.settings-dark\s*\{/.test(css), 'dark and light settings colours live in index.css');

console.log('\n🎉 All settings mode checks passed!');
