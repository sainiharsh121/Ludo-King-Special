import assert from 'node:assert';
import fs from 'node:fs';

const store = new Map<string, string>();
let full = false;
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { if (full) throw new Error('full'); store.set(k, String(v)); },
  removeItem: (k: string) => void store.delete(k),
};
const R = await import('../src/utils/rewards');
const { nextCoinLevel, levelInfo } = await import('../src/utils/levels');

console.log('--- TEST SUITE: match coins, daily gift, missions, win streak ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const day = (d: number, h = 12) => new Date(2026, 11, d, h);
const reset = () => store.clear();

// ---- daily gift ----
const week = [1, 2, 3, 4, 5, 6, 7, 8].map(d => R.claimGift(day(d)));
check(week.join() === '20,30,40,50,60,80,150,20', 'seven days in a row pay 20 to 150, then day 1 again');
check(R.claimGift(day(8, 23)) === 0, 'a second claim on the same day pays nothing');
check(R.claimGift(day(3)) === 0 && !R.giftInfo(day(3)).ready, 'turning the date back pays nothing');
check(R.giftInfo(day(8)).nextAt!.getTime() === new Date(2026, 11, 9).getTime(), 'the next gift comes at midnight');
check(R.claimGift(day(10)) === 20, 'a missed day starts again at day 1');
reset();
R.claimGift(new Date(2026, 11, 31, 23));
check(R.giftInfo(new Date(2027, 0, 1, 0, 1)).step === 2, 'the row continues over New Year');
reset(); full = true;
check(R.claimGift(day(1)) === 0, 'nothing is paid when the phone cannot save');
full = false;
check(R.claimGift(day(1)) === 20, 'and the gift is still there afterwards');

// ---- match coins ----
const me = (rank: number | null, exited = false) => ({ name: 'Harsh', rank, exited, isBot: false });
const bot = (rank: number | null) => ({ name: 'Bot', rank, exited: false, isBot: true });
const play = (rank: number | null, d = 1, vsComputer = false, exited = false, snakes = false) =>
  R.rewardMatch({ seats: [me(rank, exited), bot(rank === 1 ? 2 : 1)], ownerName: ' harsh ', snakes, vsComputer }, day(d));
reset();
check(play(1)!.matchCoins === 15 && play(2)!.matchCoins === 5, 'a win pays 15, any other finish 5');
check(play(null, 1, false, true) === null, 'leaving pays nothing');
check(R.rewardMatch({ seats: [bot(1), { ...me(2), name: 'Friend' }], ownerName: 'Harsh', snakes: false, vsComputer: false }, day(1)) === null, 'a match without the owner pays nothing');
play(1); play(1);
check(play(1)!.matchCoins === 15, 'the 5th match of the day still pays');
const sixth = play(1)!;
check(sixth.matchCoins === 0 && sixth.limitReached, 'the 6th match pays nothing and says so');
check(play(1, 2)!.matchCoins === 15, 'the next day pays again');
check(play(1, 1)!.limitReached === false && JSON.parse(store.get(R.REWARDS_STORAGE_KEY)!).paidMatches === 2, 'turning the date back keeps counting on the later day');

// ---- win streak ----
reset();
const paid: number[] = [];
for (let i = 1; i <= 13; i++) { R.startComputerMatch(day(1)); paid.push(play(1, 1, true)!.streakCoins); }
check(paid.join() === '0,0,30,0,60,0,0,0,0,150,0,0,30', 'streak pays at 3, 5 and 10 wins, then counts from 0 again');
check(R.currentStreak(day(1)) === 3, 'the running streak can be shown');
play(1, 1, false);
check(R.currentStreak(day(5)) === 3, 'other matches and other days do not change it');
R.startComputerMatch(day(1)); play(2, 1, true);
check(R.currentStreak(day(1)) === 0, 'losing ends it');
R.startComputerMatch(day(1)); play(1, 1, true);
R.leaveComputerMatch(day(1));
check(R.currentStreak(day(1)) === 1, 'leaving the results of a finished match does not end it');
R.startComputerMatch(day(1)); R.leaveComputerMatch(day(1));
check(R.currentStreak(day(1)) === 0, 'leaving a running match ends it');
R.startComputerMatch(day(1)); play(1, 1, true); R.startComputerMatch(day(1)); R.startComputerMatch(day(1));
check(play(1, 1, true)!.streak === 1, 'closing the app during a match also ends it');
check(R.isComputerMatch('VS_COMPUTER', [me(1), bot(2)], 'Harsh'), 'owner against a bot counts');
check(!R.isComputerMatch('VS_COMPUTER', [me(1), { ...me(2), name: 'Friend' }, bot(3)], 'Harsh') && !R.isComputerMatch('PASS_N_PLAY', [me(1), bot(2)], 'Harsh'), 'matches with friends and Pass N Play do not');

// ---- missions ----
reset();
const ids = (d: number) => R.missionsInfo(day(d)).missions.map(m => m.id).join();
check(new Set([1, 2, 3, 4, 5, 6].map(ids)).size >= 4 && ids(1) !== ids(2), 'the list changes from day to day');
const findDay = (want: string[]) => { for (let d = 1; d <= 30; d++) if (want.every(w => ids(d).includes(w))) return d; throw new Error('no day with ' + want); };
const d = findDay(['play2', 'cut3', 'beat1']);
check(R.claimMission('play2', day(d)) === 0, 'an unfinished mission cannot be claimed');
play(1, d, true); play(2, d);
R.countForMissions('cut', day(d)); R.countForMissions('cut', day(d));
check(R.missionsInfo(day(d)).missions.find(m => m.id === 'cut3')!.done === 2, 'progress is counted');
R.countForMissions('cut', day(d)); R.countForMissions('cut', day(d));
check(R.missionsInfo(day(d)).missions.every(m => m.ready && m.done === m.goal), 'all three can be finished, and progress stops at the goal');
check(R.claimMissionBonus(day(d)) === 0, 'the bonus waits until all three are claimed');
check(['play2', 'cut3', 'beat1'].map(id => R.claimMission(id, day(d))).join() === '20,20,20', 'each mission pays 20');
check(R.claimMission('play2', day(d)) === 0, 'a mission pays only once');
check(R.missionsInfo(day(d)).anyReady && R.claimMissionBonus(day(d)) === 30 && R.claimMissionBonus(day(d)) === 0, 'all three pay 30 extra, once');
check(!R.missionsInfo(day(d)).anyReady && R.missionsInfo(day(d + 1)).missions.every(m => m.done === 0 && !m.claimed), 'a new day starts fresh');
check(R.claimMission('home4', day(d)) === 0 && R.claimMission('nope', day(d)) === 0, 'a mission that is not on today\'s list pays nothing');
const other = findDay(['snake1', 'home4', 'win2']);
reset();
play(1, other, false, false, true); play(1, other);
for (let i = 0; i < 4; i++) R.countForMissions('home', day(other));
check(R.missionsInfo(day(other)).missions.every(m => m.ready), 'the other three missions can be finished too');

// ---- bad saved data ----
for (const bad of ['{', '5', '[]', '{"day":"x","giftStep":99,"giftDay":"2026-12-01","streak":-4,"claimed":7,"counts":null}']) {
  store.set(R.REWARDS_STORAGE_KEY, bad);
  check(R.giftInfo(day(2)).coins > 0 && R.missionsInfo(day(2)).missions.length === 3 && R.currentStreak(day(2)) === 0, `damaged save is survived: ${bad.slice(0, 20)}`);
}

// ---- next reward bar ----
check(JSON.stringify(nextCoinLevel(0)) === JSON.stringify({ level: 5, xpLeft: 700, progress: 0 }), 'a new player is 700 XP from level 5');
const mid = nextCoinLevel(700);
check(mid.level === 10 && mid.progress === 0 && levelInfo(700 + mid.xpLeft).level === 10 && levelInfo(699 + mid.xpLeft).level === 9, 'at level 5 the bar starts again towards level 10');

// ---- wiring ----
const read = (f: string) => fs.readFileSync(f, 'utf8');
const app = read('src/App.tsx');
const home = read('src/components/HomeScreen.tsx');
check(/<DailyGiftModal/.test(home) && /<MissionsModal/.test(home) && !/Gift is not ready|Missions are not ready/.test(home), 'Home opens the gift and the missions');
check((app.match(/openComputerMatch\(/g) ?? []).length === 3 && /leaveComputerMatch\(/.test(app), 'start, rematch and saved game open a computer match; Exit leaves it');
check(/countOwnerAction\(.*, 'home'\);/.test(app) && (app.match(/countOwnerAction\(.*, 'cut'\);/g) ?? []).length === 2, 'both kinds of capture and tokens reaching home are counted');
check(/<MatchRewardLine/.test(read('src/components/GameOverModal.tsx')) && /<MatchRewardLine/.test(read('src/components/SnakeGameOverModal.tsx')), 'both result screens show the coins');

console.log('\n🎉 All reward checks passed!');
