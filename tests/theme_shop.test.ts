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

check(same(THEME_PRICES, { classic: 0, wood: 500, royal: 1000, neon: 1500 }), 'prices: classic free, wood 500, royal 1000, neon 1500');
check(same(loadOwnedThemes(), ['classic']), 'a fresh phone owns only Classic');
check(same(buyTheme('wood', 400), { ok: false, balance: 400, reason: 'not-enough' }) && !isThemeOwned('wood'), 'too few coins: nothing bought, nothing spent');
check(same(buyTheme('wood', 600), { ok: true, balance: 100 }) && isThemeOwned('wood'), 'enough coins: theme bought and price taken');
const again = buyTheme('wood', 600);
check(!again.ok && again.balance === 600 && again.reason === 'owned', 'buying an owned theme spends nothing');
check(buyTheme('classic', 0).reason === 'owned', 'Classic is always owned');
markThemeOwned('neon');
check(isThemeOwned('neon'), 'markThemeOwned saves ownership');

store.set(OWNED_THEMES_STORAGE_KEY, '{bad');
check(same(loadOwnedThemes(), ['classic']), 'broken saved data falls back to Classic only');
store.set(OWNED_THEMES_STORAGE_KEY, JSON.stringify(['royal', 'gold', 42]));
check(same(loadOwnedThemes(), ['classic', 'royal']), 'unknown saved ids are dropped');

console.log('\n🎉 All theme shop checks passed!');
