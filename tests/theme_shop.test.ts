import assert from 'node:assert';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

const { THEME_PRICES, OWNED_THEMES_STORAGE_KEY, loadOwnedThemes, isThemeOwned, buyTheme, markThemeOwned } = await import('../src/utils/themeShop');

console.log('--- TEST SUITE: Theme shop ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

check(same(THEME_PRICES, { classic: 0, wood: 2500, royal: 6000, neon: 12000 }), 'prices: classic free, wood 2500, royal 6000, neon 12000');
check(same(loadOwnedThemes(), ['classic']), 'a fresh phone owns only Classic');
check(same(buyTheme('wood', 400), { ok: false, balance: 400, reason: 'not-enough' }) && !isThemeOwned('wood'), 'too few coins: nothing bought, nothing spent');
check(same(buyTheme('wood', 2600), { ok: true, balance: 100 }) && isThemeOwned('wood'), 'enough coins: theme bought and price taken');
const again = buyTheme('wood', 600);
check(!again.ok && again.balance === 600 && again.reason === 'owned', 'buying an owned theme spends nothing');
check(buyTheme('classic', 0).reason === 'owned', 'Classic is always owned');
markThemeOwned('neon');
check(isThemeOwned('neon'), 'markThemeOwned saves ownership');

store.set(OWNED_THEMES_STORAGE_KEY, '{bad');
check(same(loadOwnedThemes(), ['classic']), 'broken saved data falls back to Classic only');
store.set(OWNED_THEMES_STORAGE_KEY, JSON.stringify(['royal', 'gold', 42]));
check(same(loadOwnedThemes(), ['classic', 'royal']), 'unknown saved ids are dropped');

// ---- pickers use the shop ----
const fs = await import('node:fs');
const read = (f: string) => fs.readFileSync(f, 'utf8');
const picker = read('src/components/ThemePicker.tsx');
check(/THEME_PRICES/.test(picker) && /onBuyTheme/.test(picker) && /isThemeOwned/.test(picker), 'theme picker shows prices and buys through onBuyTheme');
for (const f of ['src/components/PassNPlaySetupScreen.tsx', 'src/components/SnakePage1Screen.tsx']) {
  check(/<ThemePicker/.test(read(f)), `${f} uses the shared theme picker`);
}
check(!/👑|🦋|🏺|💎/.test(read('src/components/PassNPlaySetupScreen.tsx') + read('src/utils/snakeSetup.ts')), 'theme lists use no emoji icons');

// ---- selected theme survives a restart (review finding 3) ----
const { loadSelectedTheme, saveSelectedTheme, SELECTED_THEME_STORAGE_KEY } = await import('../src/utils/themeShop');
store.clear();
check(loadSelectedTheme() === 'classic', 'no saved choice: Classic');
markThemeOwned('royal');
saveSelectedTheme('royal');
check(store.get(SELECTED_THEME_STORAGE_KEY) === 'royal' && loadSelectedTheme() === 'royal', 'an owned chosen theme is remembered');
store.set(SELECTED_THEME_STORAGE_KEY, 'neon');
check(loadSelectedTheme() === 'classic', 'a saved theme that is not owned falls back to Classic');

// ---- not-enough message is inside the picker (review finding 2) ----
check(/Need \{formatCoins/.test(picker) && /disabled=\{short\}/.test(picker), 'the picker itself says how many coins are missing and disables Buy');

console.log('\n🎉 All theme shop checks passed!');
