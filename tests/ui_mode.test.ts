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

const darkHexes = [...css.matchAll(/--ui-settings-dark-[\w-]+:\s*#([0-9a-f]{6})/g)].map(m => m[1]);
check(darkHexes.length === 3 && darkHexes.every(h => h.slice(0, 2) === h.slice(2, 4) && h.slice(2, 4) === h.slice(4, 6)), 'dark mode surfaces are neutral grey, with no blue tint');
check(!/ui-arcade-stage/.test(css.match(/\.settings-dark\s*\{[^}]*\}/)![0]), 'dark mode does not reuse the arcade blues');

// ---- responsive sheets (settings + leaderboard) ----
const sheet = fs.readFileSync('src/components/BottomSheet.tsx', 'utf8');
check(/max-w-\[560px\]/.test(sheet) && /mx-auto/.test(sheet), 'on tablets and landscape the sheet stays a centred card, not edge to edge');
check(/max-h-\[85%\]/.test(sheet) && /max-height:520px\)\]:max-h-\[96%\]/.test(sheet), 'sheet height follows the screen it opens in; phone landscape gives it nearly the full height');
const frame = fs.readFileSync('src/components/MobileFrame.tsx', 'utf8');
check((frame.match(/\[contain:layout\]/g) ?? []).length === 2, 'sheets and popups open inside the desktop phone frame, not over the whole window');
check(/@container/.test(sheet) && !/sm:(hidden|inline)/.test(modal), 'tab labels follow the sheet width, not the window width');
check(/short: 'Snake & Ladder'/.test(modal) && /whitespace-nowrap/.test(modal), 'tab labels stay on one line on a 360px phone');

console.log('\n🎉 All settings mode checks passed!');
