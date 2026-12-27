import fs from 'fs';
import path from 'path';

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) { console.error(`❌ FAIL: ${name}`); process.exit(1); }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

import { NINE_TOKEN_COLORS } from '../src/components/TokenPreviewSVG';
import {
  SNAKE_STORAGE_KEYS, defaultHexes, resizeHexes, pickColor, isSetupComplete, loadSnakeSetup, saveSnakeSetup,
  defaultNames, setName, playerName, shuffleHexes, swapFirstTwo, MAX_NAME_LENGTH,
} from '../src/utils/snakeSetup';

const P = NINE_TOKEN_COLORS.map(c => c.hex);
const unique = (a: string[]) => new Set(a).size === a.length;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('--- TEST SUITE: snake_page_1 setup logic ---');

check('defaultHexes(3) is the first 3 palette colours', same(defaultHexes(3), P.slice(0, 3)));
check('resizeHexes trims to the player count', same(resizeHexes([P[4], P[5], P[6], P[7]], 2), [P[4], P[5]]));
{
  const grown = resizeHexes([P[4], P[5]], 4);
  check('resizeHexes grows with unique colours and keeps the first ones', grown.length === 4 && unique(grown) && grown[0] === P[4] && grown[1] === P[5]);
}

check('first pick fills slot 0', same(pickColor([], P[0], 3, 0), { hexes: [P[0]], activeSlot: 0 }));
check('second pick moves the active slot to 1', same(pickColor([P[0]], P[1], 3, 0), { hexes: [P[0], P[1]], activeSlot: 1 }));
check('tapping a chosen colour un-picks it', same(pickColor([P[0], P[1]], P[0], 2, 0), { hexes: [P[1]], activeSlot: 0 }));
check('when full, a tap replaces the active slot and advances', same(pickColor([P[0], P[1]], P[2], 2, 1), { hexes: [P[0], P[2]], activeSlot: 0 }));

check('setup is incomplete until exactly N colours are chosen', isSetupComplete([P[0]], 2) === false && isSetupComplete([P[0], P[1]], 2) === true);

// ---- saved data ----
store.clear();
check('empty storage gives the defaults (seat 1 is the profile name)', same(loadSnakeSetup(), { token: 'pin', playerCount: 2, hexes: defaultHexes(2), names: ['Admin', ...defaultNames().slice(1)] }));

saveSnakeSetup({ token: 'ninja', playerCount: 3, hexes: [P[3], P[1], P[5]], names: ['Asha', 'Ravi', 'Mira', 'Kabir'] });
check('save then load round-trips (including player names)', same(loadSnakeSetup(), { token: 'ninja', playerCount: 3, hexes: [P[3], P[1], P[5]], names: ['Asha', 'Ravi', 'Mira', 'Kabir'] }));
check('saved data uses the ludo_snake_ keys', SNAKE_STORAGE_KEYS.token === 'ludo_snake_token' && SNAKE_STORAGE_KEYS.playerCount === 'ludo_snake_playercount' && SNAKE_STORAGE_KEYS.hexes === 'ludo_snake_hexes' && SNAKE_STORAGE_KEYS.names === 'ludo_snake_names' && store.has('ludo_snake_token'));

// Review focus 1: corrupted saved data
store.clear();
store.set(SNAKE_STORAGE_KEYS.hexes, '{bad json');
store.set(SNAKE_STORAGE_KEYS.token, 'dragon');
store.set(SNAKE_STORAGE_KEYS.playerCount, '7');
store.set(SNAKE_STORAGE_KEYS.names, '{bad json');
check('corrupted saved data falls back to the defaults', same(loadSnakeSetup(), { token: 'pin', playerCount: 2, hexes: defaultHexes(2), names: ['Admin', ...defaultNames().slice(1)] }));

// Review focus 2: duplicate / unknown / too many colours
store.clear();
store.set(SNAKE_STORAGE_KEYS.playerCount, '3');
store.set(SNAKE_STORAGE_KEYS.hexes, JSON.stringify([P[0], P[0], 'not-a-colour', P[2], P[3], P[4]]));
check('saved colours are de-duplicated, validated and trimmed to the player count', same(loadSnakeSetup().hexes, [P[0], P[2], P[3]]));

store.clear();
store.set(SNAKE_STORAGE_KEYS.playerCount, '4');
store.set(SNAKE_STORAGE_KEYS.hexes, JSON.stringify([P[1]]));
{
  const h = loadSnakeSetup().hexes;
  check('too few saved colours are topped up with unique ones', h.length === 4 && unique(h) && h[0] === P[1]);
}

// ---- player names ----
check('default names are Player 1..4', same(defaultNames(), ['Player 1', 'Player 2', 'Player 3', 'Player 4']));
check('setName changes only that player and caps at 14 characters', same(setName(defaultNames(), 1, 'Ravi'), ['Player 1', 'Ravi', 'Player 3', 'Player 4']) && setName(defaultNames(), 0, 'A very long player name')[0] === 'A very long pl');
check('a blank name shows the default Player N', playerName(['  ', 'Ravi', '', ''], 0) === 'Player 1' && playerName(['  ', 'Ravi', '', ''], 1) === 'Ravi' && playerName([], 3) === 'Player 4');
store.clear();
store.set(SNAKE_STORAGE_KEYS.names, JSON.stringify(['A very long player name indeed', 5, null]));
check('saved names are validated, capped and padded to 4', same(loadSnakeSetup().names, ['A very long pl', 'Player 2', 'Player 3', 'Player 4']));

// ---- dice shuffle and swap ----
{
  const a = shuffleHexes(4, () => 0);
  const b = shuffleHexes(4, () => 0.999);
  check('shuffleHexes gives N distinct palette colours', a.length === 4 && unique(a) && a.every(h => P.includes(h)) && b.length === 4 && unique(b));
  check('shuffleHexes really changes with the random source', !same(a, b));
  check('shuffleHexes works for 2 and 3 players', shuffleHexes(2).length === 2 && unique(shuffleHexes(3)) && shuffleHexes(3).length === 3);
}
check('swapFirstTwo swaps player 1 and 2 colours', same(swapFirstTwo([P[0], P[1]]), [P[1], P[0]]) && same(swapFirstTwo([P[0], P[1], P[2]]), [P[1], P[0], P[2]]));
check('swapFirstTwo leaves a single colour alone', same(swapFirstTwo([P[0]]), [P[0]]));

// Review focus 3: 4 -> 2 -> 4 players
{
  const back = resizeHexes(resizeHexes(defaultHexes(4), 2), 4);
  check('switching 4 -> 2 -> 4 players keeps the first two colours and stays unique', back.length === 4 && unique(back) && back[0] === P[0] && back[1] === P[1]);
}

// ---- the page ----
const pagePath = path.resolve(process.cwd(), 'src/components/SnakePage1Screen.tsx');
check('SnakePage1Screen.tsx exists', fs.existsSync(pagePath));
const page = fs.readFileSync(pagePath, 'utf8');
check('page is exported and framed by SetupShell with a Back-to-lobby button', /export const SnakePage1Screen/.test(page) && /<SetupShell/.test(page) && /Snakes (&|&amp;) Ladders/.test(page) && /backLabel="Back to lobby"/.test(page));
{
  const order = ['Board theme', 'Select token', 'title="Players"', 'Token colours', 'title="Names"'].map(s => page.indexOf(s));
  check('sections are in order: theme, token, players, colours, names', order.every(i => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]));
}
check('player choices are 2, 3 and 4', /options=\{\[2, 3, 4\]\}/.test(page));
check('Play is disabled until every player has a colour', /disabled=\{!isSetupComplete\(/.test(page));
check('page loads and saves its choices', /loadSnakeSetup\(/.test(page) && /saveSnakeSetup\(/.test(page));
check('Play saves the setup and opens the board page (onPlay)', /onPlay: \(\) => void/.test(page) && /onPlay\(\)/.test(page));
check('page has no raw hex colour codes', !/#[0-9a-fA-F]{3,8}\b/.test(page));
check('colour box has a dice (random colours) and a swap button, swap only for 2 players', /Dices/.test(page) && /shuffleHexes\(/.test(page) && /swapFirstTwo\(/.test(page) && /playerCount === 2/.test(page));
check('every player has a name box limited to 14 characters', MAX_NAME_LENGTH === 14 && /maxLength=\{MAX_NAME_LENGTH\}/.test(page) && /setName\(/.test(page) && /Player \$\{idx \+ 1\} name/.test(page));
check('Android Back closes the open theme popup first (useBackHandler)', /useBackHandler\(showThemes, closeThemes\)/.test(page));

// ---- wiring ----
const read = (p: string) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
const appSrc = read('src/App.tsx');
const homeSrc = read('src/components/HomeScreen.tsx');
const navSrc = read('src/utils/nativeNavigation.ts');
const typesSrc = read('src/types/ludo.ts');

check('AppScreen has SNAKE_PAGE_1', /'SNAKE_PAGE_1'/.test(typesSrc));
check('App maps the screen to the snake_page_1 hash', /SNAKE_PAGE_1: 'snake_page_1'/.test(appSrc));
check('App renders SnakePage1Screen on the SNAKE_PAGE_1 screen', /currentScreen === 'SNAKE_PAGE_1'/.test(appSrc) && /<SnakePage1Screen/.test(appSrc));
check('Back from the page goes to HOME', /<SnakePage1Screen[\s\S]{0,200}onBack=\{\(\) => setCurrentScreen\('HOME'\)\}/.test(appSrc));
check('lobby tile opens the page', /onStartSnakesLadders=/.test(appSrc) && /onStartSnakesLadders/.test(homeSrc) && !/coming soon/i.test(homeSrc));
{
  // Review focus 4: the snake hash check must run before the broader pass/play/page checks, in both places
  const marker = "hash.includes('pass-classic')";
  const c1 = appSrc.indexOf(marker);
  const c2 = appSrc.indexOf(marker, c1 + 1);
  const s1 = appSrc.indexOf("hash.includes('snake')");
  const s2 = appSrc.indexOf("hash.includes('snake')", s1 + 1);
  check('#snake_page_1 is recognised before the other hash checks (initial load and hash change)', s1 >= 0 && s1 < c1 && s2 > c1 && s2 < c2);
}
check('saved screen whitelist includes SNAKE_PAGE_1', /'TEAM_UP_TASK_SELECTION',\s*'SNAKE_PAGE_1'|'SNAKE_PAGE_1',\s*'TEAM_UP_TASK_SELECTION'|'GAME',\s*'SNAKE_PAGE_1'|'SNAKE_PAGE_1',\s*'GAME'/.test(appSrc));
// Review focus 5: hardware Back
check('Android Back on the page goes to HOME', /case 'SNAKE_PAGE_1':\s*return \{ type: 'GO_TO', screen: 'HOME' \}/.test(navSrc));

console.log(`\n🎉 All ${passed} snake_page_1 checks passed!`);
