import assert from 'node:assert';
import fs from 'node:fs';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
const { SPIN_SEGMENTS, pickSegment, prizeOf, prizeLabel, spinOnce, isSpinReady, nextSpinAt, todaysPrizeLabel, timeUntil, landingRotation, spinProgress, tickTimes, SPIN_STORAGE_KEY } = await import('../src/utils/dailySpin');
const { unlockedAvatars, lockedAvatars, unlockAvatar } = await import('../src/utils/avatarShop');
const { addOwnerXp, loadStats, OWNER_KEY } = await import('../src/utils/playerStats');
const { ADMIN_PROFILE_STORAGE_KEY, PROFILE_AVATARS } = await import('../src/utils/customSettings');

console.log('--- TEST SUITE: Daily spin ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

// ---- prizes and chances ----
const sum = (kind: string) => SPIN_SEGMENTS.filter(s => s.kind === kind).reduce((t, s) => t + s.chance, 0);
check(SPIN_SEGMENTS.length === 8, 'the wheel has 8 slices');
check(SPIN_SEGMENTS.filter(s => s.kind === 'coins').map(s => s.amount).join() === '10,25,50,100', 'coin prizes are 10, 25, 50 and 100');
check(sum('coins') === 60 && sum('xp') === 34 && sum('avatar') === 6, 'chances: coins 60%, XP 34%, avatar 6%');
const hits = new Array(8).fill(0);
for (let i = 0; i < 100; i++) hits[pickSegment(() => (i + 0.5) / 100)]++;
check(hits.every((h, i) => h === SPIN_SEGMENTS[i].chance), 'each slice is picked exactly as often as its chance says');
check(pickSegment(() => 0) === 0 && pickSegment(() => 0.999999) === 7, 'the edges of the random range pick a real slice');

// ---- avatar slice ----
const avatarSlice = SPIN_SEGMENTS.findIndex(s => s.kind === 'avatar');
const none = prizeOf(avatarSlice, [], () => 0);
check(none.kind === 'xp' && none.amount === 25, 'with no locked avatar left, the avatar slice pays 25 XP');
const won = prizeOf(avatarSlice, ['🐼', '🦊'], () => 0.99);
check(won.kind === 'avatar' && won.avatar === '🦊', 'with locked avatars, the slice gives one of them');
check(prizeLabel({ kind: 'coins', amount: 50 }) === '50 coins' && prizeLabel({ kind: 'xp', amount: 20 }) === '20 XP', 'prizes have plain labels');

// ---- once a day ----
const day = (d: number, h = 12, m = 0) => new Date(2026, 11, d, h, m);
check(isSpinReady(day(28)), 'a new player can spin');
const first = spinOnce(day(28), [], () => 0);
check(!!first && first.prize.kind === 'coins' && first.prize.amount === 10, 'the spin gives a prize');
check(!isSpinReady(day(28, 23, 59)) && spinOnce(day(28, 23, 59), [], () => 0) === null, 'no second spin on the same day');
check(todaysPrizeLabel(day(28)) === '10 coins', "today's prize is remembered after closing the app");
check(nextSpinAt(day(28))!.getTime() === new Date(2026, 11, 29).getTime(), 'the next spin comes at midnight');
check(isSpinReady(day(29, 0, 0)) && todaysPrizeLabel(day(29)) === null, 'a new day gives a new spin');
check(!isSpinReady(day(27)), 'turning the phone date back gives no extra spin');
store.set(SPIN_STORAGE_KEY, '{broken');
check(isSpinReady(day(28)), 'damaged saved data does not block the wheel');
check(timeUntil(day(29, 0, 0), new Date(2026, 11, 28, 18, 46, 55)) === '5h 13m 05s', 'waiting time shows hours, minutes and seconds');
check(timeUntil(day(29, 0, 0), new Date(2026, 11, 28, 23, 50, 51)) === '9m 09s', 'hours are left out in the last hour');
check(timeUntil(day(29, 0, 0), new Date(2026, 11, 28, 23, 59, 59, 500)) === '1s', 'the last moment reads 1s, not 0s');
check(timeUntil(day(28, 0, 0), day(28, 18, 47)) === '0s', 'a time in the past reads 0s');
const realSet = localStorage.setItem;
store.clear();
localStorage.setItem = () => { throw new Error('full'); };
check(spinOnce(day(28), [], () => 0) === null, 'if the spin cannot be saved, no prize is given (no endless spins)');
localStorage.setItem = realSet;

// ---- the wheel stops on the prize ----
for (let i = 0; i < 8; i++) {
  for (const jitter of [0, 0.5, 0.999]) {
    const r = landingRotation(1234, i, () => jitter);
    const under = (((360 - (r % 360)) % 360) + 22.5) % 360; // angle of the wheel under the top pointer
    assert.ok(Math.floor(under / 45) === i && r - 1234 >= 5 * 360, `slice ${i} under the pointer`);
  }
}
check(true, 'the pointer always ends inside the winning slice, after at least 5 turns');

// ---- how the wheel turns ----
{
  const speed = Array.from({ length: 100 }, (_, i) => spinProgress((i + 1) / 100) - spinProgress(i / 100));
  const top = speed.indexOf(Math.max(...speed));
  check(spinProgress(0) === 0 && spinProgress(1) === 1 && speed.every(v => v > 0), 'the wheel only turns forward, from start to end');
  check(top > 0 && top <= 12 && speed.slice(top + 1).every((v, i) => v < speed[top + i] + 1e-9), 'it speeds up briefly, then slows down all the way');
  const ticks = tickTimes(10, 1900);
  check(ticks.length === 42 && ticks.every((t, i) => t > 0 && t < 1 && (i === 0 || t > ticks[i - 1])), 'one tick for each slice line that passes the pointer');
}

// ---- XP for the owner ----
store.clear();
let r = addOwnerXp(50, 'Harsh');
check(loadStats()[OWNER_KEY].xp === 50 && loadStats()[OWNER_KEY].games === 0 && r.ownerLevelAfter === 1, 'spin XP is saved without counting a match');
r = addOwnerXp(50, 'Harsh');
check(r.ownerLevelBefore === 1 && r.ownerLevelAfter === 2 && r.coinsEarned === 0, 'spin XP can raise the level');
addOwnerXp(590, 'Harsh');
r = addOwnerXp(10, 'Harsh');
check(r.ownerLevelAfter === 5 && r.coinsEarned === 250, 'reaching level 5 by spinning also pays 250 coins');

// ---- avatars ----
store.clear();
check(lockedAvatars().length === 0 && unlockedAvatars().length === PROFILE_AVATARS.length, 'today every avatar is open');
const LOCK = ['🐼', '🦊'];
store.set(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify({ name: 'Harsh', avatar: '🐼', photo: null }));
check(lockedAvatars(LOCK).join() === '🦊', 'an avatar already in use stays open when it gets locked later');
store.set(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify({ name: 'Harsh', avatar: '🦁', photo: null }));
check(lockedAvatars(LOCK).join() === '🦊', 'and it stays open after switching to another one');
unlockAvatar('🦊');
check(lockedAvatars(LOCK).length === 0, 'a won avatar is opened and remembered');

// ---- wiring ----
const read = (f: string) => fs.readFileSync(f, 'utf8');
const home = read('src/components/HomeScreen.tsx');
const wheel = read('src/components/SpinWheelModal.tsx');
check(/<SpinWheelModal/.test(home) && !/Spin is not ready yet/.test(home), 'the Home Spin button opens the wheel');
check(/<BottomSheet/.test(wheel) && !/#[0-9a-fA-F]{6}|(?<!tran)slate-|25000/.test(wheel), 'the wheel uses the shared sheet and colours, and no old jackpot prizes');
check(/lockedAvatars\(\)/.test(read('src/components/SetupModal.tsx')), 'Settings shows which avatars are locked');

check(/\}, \[isOpen\]\);/.test(read('src/utils/nativeNavigation.ts')), 'the countdown cannot move the wheel above a Level Up popup for the Back button');

console.log('\n🎉 All daily spin checks passed!');
