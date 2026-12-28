import assert from 'node:assert';
import fs from 'node:fs';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
const root = { dataset: {} as Record<string, string> };
(globalThis as any).document = { documentElement: root };
const { loadUiMode, saveUiMode, applyUiMode, UI_MODES, UI_MODE_STORAGE_KEY, OLD_SETTINGS_MODE_KEY } = await import('../src/utils/uiMode');

console.log('--- TEST SUITE: Blue / Dark / Light look of the whole game ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

check(UI_MODES.join() === 'blue,dark,light', 'three looks: blue, dark, light');
check(loadUiMode() === 'blue', 'a new player starts on blue');
store.set(OLD_SETTINGS_MODE_KEY, 'dark');
check(loadUiMode() === 'blue', 'the old settings-only dark choice lands on blue');
store.set(OLD_SETTINGS_MODE_KEY, 'light');
check(loadUiMode() === 'light', 'a player who had picked light keeps light');
for (const m of UI_MODES) {
  saveUiMode(m);
  check(loadUiMode() === m && root.dataset.uiMode === m, `${m} is remembered and applied to the page at once`);
}
store.set(UI_MODE_STORAGE_KEY, 'purple');
check(loadUiMode() === 'light', 'an unknown saved value falls back to the default rules');
applyUiMode('dark');
check(root.dataset.uiMode === 'dark', 'applyUiMode sets data-ui-mode on <html>');
const { systemBarsStyle } = await import('../src/utils/uiMode');
check(systemBarsStyle('light', false) === 'LIGHT', 'Light: dark clock and battery icons on the pale page');
check(systemBarsStyle('dark', false) === 'DARK' && systemBarsStyle('blue', false) === 'DARK', 'Blue and Dark: white clock and battery icons');
check(systemBarsStyle('light', true) === 'DARK', 'the splash is dark in every look, so its icons stay white');
check(/setSplashOpen\(currentScreen === 'SPLASH'\)/.test(fs.readFileSync('src/App.tsx', 'utf8')), 'the icons change when the splash closes');
const main = fs.readFileSync('src/main.tsx', 'utf8');
check(main.indexOf('applyUiMode(loadUiMode())') > -1 && main.indexOf('applyUiMode(loadUiMode())') < main.indexOf('createRoot('), 'the look is applied before the first paint');

const modal = fs.readFileSync('src/components/SetupModal.tsx', 'utf8');
check(/<BottomSheet/.test(modal), 'settings open as a bottom sheet, not full screen');
check(!/amber-|orange-|rose-|from-amber/.test(modal), 'settings use no orange / amber / rose colours');
check(/`settings-\$\{mode\}`/.test(modal), 'the settings sheet follows the chosen look');
check(/'Blue'/.test(modal) && /'Dark'/.test(modal) && /'Light'/.test(modal) && /Look of the whole game/.test(modal), 'Appearance offers Blue, Dark and Light for the whole game');
check(!/modeToggle/.test(modal), 'no second sun / moon button in the header');
const css = fs.readFileSync('src/index.css', 'utf8');
check(['blue', 'dark', 'light'].every(m => css.includes(`.settings-${m} {`)), 'settings colours of all three looks live in index.css');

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

// ---- contrast of the shared colours in every look ----
type RGBA = [number, number, number, number];
const block = (sel: string) => Object.fromEntries(
  [...(css.split(sel + ' {')[1]?.split('\n}')[0] ?? '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]),
);
const base = block(':root');
const tw: Record<string, string> = {}; // Tailwind's own slate colours (sRGB)
for (const [n, h] of Object.entries({ 50: 'f8fafc', 100: 'f1f5f9', 200: 'e2e8f0', 300: 'cad5e2', 400: '90a1b9', 500: '62748e', 600: '45556c', 700: '314158', 800: '1d293d', 900: '0f172b', 950: '020618' })) tw[`--color-slate-${n}`] = '#' + h;
const colour = (vars: Record<string, string>, value: string): RGBA => {
  const v = value.match(/^var\((--[\w-]+)\)$/);
  if (v) { assert.ok(vars[v[1]], `${v[1]} is defined`); return colour(vars, vars[v[1]]); }
  if (value.startsWith('#')) return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).concat(1) as RGBA;
  const n = value.match(/[\d.]+/g)!.map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
};
const over = (top: RGBA, bottom: RGBA, alpha = top[3]): RGBA => [0, 1, 2].map(i => top[i] * alpha + bottom[i] * (1 - alpha)).concat(1) as RGBA;
const lum = (c: RGBA) => { const [r, g, b] = c.map(x => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: RGBA, b: RGBA) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const m of UI_MODES) {
  const vars = { ...tw, ...base, ...(m === 'blue' ? {} : block(`:root[data-ui-mode='${m}']`)) };
  const get = (name: string) => colour(vars, `var(${name})`);
  const page = get('--ui-page');
  const glass = over(get('--ui-glass'), page);
  const ink = get('--ui-ink');
  const pairs: [string, RGBA, RGBA, number][] = [
    ['text on the page', ink, page, 7],
    ['text on glass', ink, glass, 7],
    ['hint text (60%) on glass', over(ink, glass, 0.6), glass, 4.5],
    ['gold headings on glass', get('--ui-gold'), glass, 4.5],
    ['text in a popup', ink, get('--ui-panel-solid'), 7],
    ['gold heading in a popup', get('--ui-gold'), get('--ui-panel-solid'), 4.5],
    ['match popup text', get('--ui-200'), get('--ui-800'), 7],
    ['match popup hint', get('--ui-400'), get('--ui-900'), 4.5],
    ['text on a bottom sheet', ink, get('--ui-sheet-1'), 7],
    ['text on the match page', ink, get('--ui-match-bg-2'), 4.5],
    ['result row name', ink, over(get('--ui-modal-row-bg'), get('--ui-modal-card-bg-1')), 7],
    ['result row Winner', get('--ui-modal-winner'), over(get('--ui-modal-row-bg'), get('--ui-modal-card-bg-1')), 4.5],
    ['result row Loser', get('--ui-modal-loser-text'), over(get('--ui-modal-row-bg'), get('--ui-modal-card-bg-1')), 3],
  ];
  for (const [name, a, b, min] of pairs) check(ratio(a, b) >= min, `${m}: ${name} is readable (${ratio(a, b).toFixed(1)}:1, needs ${min})`);
}

// ---- no page part keeps a colour that only works on navy ----
const THEMED = ['SetupUI', 'BottomSheet', 'HomeScreen', 'PassNPlaySetupScreen', 'PassNPlayClassicSetupScreen', 'PassNPlayTeamUpSetupScreen', 'SnakePage1Screen', 'SnakePage2Screen', 'ThemePicker', 'LeaderboardModal', 'LevelUpModal', 'ExitPlayerModal', 'SnakeGameOverModal', 'SnakeGameScreen', 'SavedGamesModal', 'ThemesModal', 'SpinWheelModal', 'RewardModals', 'MatchRewardLine'];
const files = [...THEMED.map(n => `src/components/${n}.tsx`), 'src/App.tsx'];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const fixed = src.split('\n').flatMap((line, i) =>
    /mode-fixed/.test(line) ? [] : [...line.matchAll(/(?<![\w:-])(?:hover:|active:|group-hover:)?(?:text|bg|border|from|to|via)-(?:white\/\d+|slate-(?:[1-8]00|900)\b)/g)].map(m => `${i + 1}: ${m[0]}`));
  check(fixed.length === 0, `${f.split('/').pop()} uses the shared colours only${fixed.length ? ' -> ' + fixed.join(', ') : ''}`);
}
const scrims = [...THEMED, 'GameOverModal'].map(n => `src/components/${n}.tsx`).concat('src/App.tsx').filter(f => /inset-0[^"`]*bg-slate-950/.test(fs.readFileSync(f, 'utf8')));
check(scrims.length === 0, `the layer behind popups follows the look (no navy tint in Dark)${scrims.length ? ' -> ' + scrims.join(', ') : ''}`);
check(!/data-ui-mode|--ui-page/.test(fs.readFileSync('src/components/SplashScreen.tsx', 'utf8')), 'the splash screen keeps its own dark look');

console.log('\n🎉 All look (Blue / Dark / Light) checks passed!');
