import assert from 'node:assert';
import fs from 'node:fs';
import { resolveBackAction } from '../src/utils/nativeNavigation';
import { pageDirection, runPageTransition } from '../src/utils/pageTransition';
import { getSavedGames } from '../src/utils/savedGamesEngine';

console.log('--- TEST SUITE: phone Back / Home / Recents, page animation, app safety ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const read = (f: string) => fs.readFileSync(f, 'utf8');

const base = {
  currentScreen: 'HOME' as const, gameMode: 'PASS_N_PLAY' as const, isGameMenuOpen: false, isExitPlayerOpen: false,
  isExitMatchConfirmOpen: false, isExitAppConfirmOpen: false, isSettingsOpen: false, isGameOverOpen: false,
};
const back = (over: Record<string, unknown>) => {
  const a = resolveBackAction({ ...base, ...over } as Parameters<typeof resolveBackAction>[0]);
  return a?.type === 'GO_TO' ? a.screen : a?.type;
};
check(back({}) === 'OPEN_EXIT_APP_CONFIRM', 'Back on the lobby asks before closing the game');
check(back({ isExitAppConfirmOpen: true }) === 'CLOSE_EXIT_APP_CONFIRM', 'Back closes that question again');
check(back({ isSettingsOpen: true }) === 'CLOSE_TOP_MODAL', 'Back closes Settings first');
check(back({ currentScreen: 'PASS_N_PLAY_SETUP' }) === 'HOME', 'mode page goes back to the lobby');
check(back({ currentScreen: 'PASS_N_PLAY_CLASSIC_SETUP' }) === 'PASS_N_PLAY_SETUP', 'Classic setup goes back one page');
check(back({ currentScreen: 'PASS_N_PLAY_CLASSIC_SETUP', gameMode: 'VS_COMPUTER' }) === 'HOME', 'Vs Computer setup goes back to the lobby');
check(back({ currentScreen: 'PASS_N_PLAY_TEAM_UP_SETUP' }) === 'PASS_N_PLAY_SETUP', 'Team Up setup goes back one page');
check(back({ currentScreen: 'SNAKE_PAGE_1' }) === 'HOME', 'Snakes page 1 goes back to the lobby');
check(back({ currentScreen: 'SNAKE_PAGE_2' }) === 'SNAKE_PAGE_1', 'Snakes page 2 goes back to page 1');
check(back({ currentScreen: 'GAME' }) === 'OPEN_EXIT_MATCH_CONFIRM', 'Back in a match asks first');
check(back({ currentScreen: 'GAME', isGameOverOpen: true }) === 'LEAVE_GAME_OVER', 'Back on the results leaves the match');

check(pageDirection('HOME', 'SNAKE_PAGE_1') === 'forward' && pageDirection('SNAKE_GAME', 'SNAKE_PAGE_2') === 'back', 'pages slide forward and back');

// The page must change even where the browser cannot animate it
let changed = 0;
(globalThis as any).document = { visibilityState: 'visible', documentElement: { dataset: {} } };
(globalThis as any).window = { matchMedia: () => ({ matches: false }) };
runPageTransition('HOME', 'GAME', () => { changed++; });
check(changed === 1, 'old phones without page animation still change page');
let animated = 0;
(globalThis as any).document.startViewTransition = (cb: () => void) => { animated++; cb(); return { ready: Promise.resolve(), finished: Promise.resolve() }; };
runPageTransition('HOME', 'GAME', () => { changed++; });
check(changed === 2 && animated === 1, 'new phones animate the change');
(globalThis as any).window = { matchMedia: () => ({ matches: true }) };
runPageTransition('HOME', 'GAME', () => { changed++; });
check(changed === 3 && animated === 1, 'reduced motion changes page without animation');

// Every popup answers Back
const popups = fs.readdirSync('src/components').filter(f => f.endsWith('.tsx'))
  .filter(f => /role="dialog"|(?:fixed|absolute) inset-0 z-(?:50|\[70\])/.test(read(`src/components/${f}`)));
for (const f of popups) check(/useBackHandler\(/.test(read(`src/components/${f}`)), `${f}: Back closes the popup`);

// Animation classes really exist (they were used for months without any CSS behind them)
const css = read('src/index.css');
const used = new Set<string>();
for (const f of ['src/App.tsx', ...fs.readdirSync('src/components').map(n => `src/components/${n}`)]) {
  for (const m of read(f).matchAll(/(?<![\w-])(animate-in|animate-fade-in|fade-in|zoom-in(?:-\d+)?|slide-in-from-bottom(?:-\d+)?)(?![\w-])/g)) used.add(m[1]);
}
for (const c of used) check(css.includes(`@utility ${c} {`), `"${c}" has CSS`);

// Damaged saves never reach the board
const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null };
const good = { id: 'a', rules: {}, activePlayerIndex: 0, players: [{ id: 'p', name: 'A', color: 'RED', pawns: [{ id: 0, step: 3 }] }] };
store.ludo_saved_games = JSON.stringify([good, null, 7, { id: 'b' }, { ...good, activePlayerIndex: 9 }, { ...good, players: [{ name: 'x' }] }]);
check(getSavedGames().length === 1, 'damaged saved games are skipped');

// Android safety
const manifest = read('android/app/src/main/AndroidManifest.xml');
const permissions = [...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map(m => m[1]);
check(permissions.every(p => p === 'android.permission.INTERNET'), 'no access to contacts, files, camera, location or anything else');
check(/usesCleartextTraffic="false"/.test(manifest), 'unencrypted traffic is off');
check(!/<external-path/.test(read('android/app/src/main/res/xml/file_paths.xml')), 'shared storage is not exposed');
check(!/https?:\/\//.test(read('index.html')), 'the page loads nothing from the internet');
