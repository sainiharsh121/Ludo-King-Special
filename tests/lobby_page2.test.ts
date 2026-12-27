import fs from 'fs';
import path from 'path';
import {
  COINS_STORAGE_KEY, STARTING_COINS, sanitizeCoins, loadCoins, saveCoins, addCoins, spendCoins, formatCoins,
} from '../src/utils/coins';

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

console.log('--- TEST SUITE: Page 2 lobby + coins ---');

// ---- coins ----
check('coins start at 0 on a fresh install', STARTING_COINS === 0 && loadCoins() === 0);
saveCoins(1250);
check('balance is saved and loaded back', store.get(COINS_STORAGE_KEY) === '1250' && loadCoins() === 1250);
check('adding coins increases the balance', addCoins(100, 50) === 150);
check('adding zero, negative or invalid amounts changes nothing', addCoins(100, 0) === 100 && addCoins(100, -5) === 100 && addCoins(100, NaN) === 100);
check('spending coins lowers the balance', JSON.stringify(spendCoins(100, 40)) === '{"ok":true,"balance":60}');
check('spending more than you have fails and keeps the balance', JSON.stringify(spendCoins(30, 40)) === '{"ok":false,"balance":30}');
check('a broken saved value falls back to 0', (store.set(COINS_STORAGE_KEY, 'abc'), loadCoins() === 0) && sanitizeCoins(-7) === 0);
check('balance is shown with thousands separators', formatCoins(8350) === '8,350' && formatCoins(0) === '0');

// ---- lobby screen ----
const home = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HomeScreen.tsx'), 'utf8');
const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
check('lobby is built from components, not the old screenshot image', !/page2_lobby_clean/.test(home));
check('lobby has Pass N Play, Snakes & Ladders and Vs Computer', /PASS N PLAY/.test(home) && /SNAKES &amp; LADDERS/.test(home) && /VS COMPUTER/.test(home));
check('Online, Friends and Team Up are gone from the lobby', !/Online|Friends|Team ?Up|TEAM UP/i.test(home));
check('Pass N Play card has a slot for the player\'s own picture', /PASS_N_PLAY_IMAGE/.test(home));
check('Vs Computer is playable (no locked toast)', /onStartVsComputer/.test(home) && !/showLockedToast/.test(home));
check('lobby shows the coin balance and a dock with Home, Leaderboard and Settings', /formatCoins\(coins\)/.test(home) && /label="Home"/.test(home) && /label="Leaderboard"/.test(home) && /label="Settings"/.test(home) && /onClick=\{click\(onOpenSettings\)\}/.test(home));
check('lobby profile comes from the saved profile (photo or emoji avatar)', /loadAdminProfile/.test(home) && /profile\.photo/.test(home));
check('lobby shows the owner level from saved stats', /getOwnerLevel/.test(home));
check('Leaderboard opens the leaderboard (no placeholder toast)', /LeaderboardModal/.test(home) && !/jald hi milega/.test(home));
check('game-over cards wait while the level-up card is open (Back cannot skip it)', /isOpen=\{isGameOverOpen && !levelUp\}/.test(app) && /holdResults=\{!!levelUp\}/.test(app));
check('App feeds the live coin balance to the lobby', /useCoins\(\)/.test(app) && /coins=\{coins\}/.test(app));

console.log(`\n🎉 All ${passed} lobby / coins checks passed!`);
