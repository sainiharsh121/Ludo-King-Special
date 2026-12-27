import assert from 'node:assert';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

const { loadStats, recordMatch, getOwnerLevel, getLeaderboard, STATS_STORAGE_KEY, OWNER_KEY } = await import('../src/utils/playerStats');

console.log('--- TEST SUITE: Player stats and owner level ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const seat = (name: string, rank: number | null, extra: Partial<{ exited: boolean; isBot: boolean }> = {}) =>
  ({ name, rank, exited: false, isBot: false, ...extra });
const reset = () => store.clear();

reset();
recordMatch([seat('Admin', 1), seat('Bot', 2, { isBot: true })], 'Admin');
let s = loadStats();
check(s[OWNER_KEY]?.xp === 100 && s[OWNER_KEY].games === 1 && s[OWNER_KEY].wins === 1, 'owner beating a bot gets 100 XP, 1 game, 1 win');
check(Object.keys(s).length === 1, 'bots are not stored');

reset();
recordMatch([seat(' admin ', 1)], 'Admin');
check(loadStats()[OWNER_KEY]?.xp === 100, 'owner name match ignores case and spaces');

reset();
recordMatch([seat('Ravi', 1), seat('Admin', 2)], 'Admin');
s = loadStats();
check(s['p:ravi']?.xp === 100 && s['p:ravi'].name === 'Ravi', 'a friend who wins gets 100 XP under their name');
check(s[OWNER_KEY]?.xp === 30, 'owner finishing 2nd gets 30 XP');

reset();
recordMatch([seat('Admin', 1), seat('Ravi', null, { exited: true })], 'Admin');
s = loadStats();
check(s['p:ravi']?.xp === 0 && s['p:ravi'].games === 1, 'a player who left gets no XP but the game counts');

reset();
store.set(STATS_STORAGE_KEY, JSON.stringify({ [OWNER_KEY]: { name: 'Admin', xp: 690, games: 7, wins: 6 } }));
let r = recordMatch([seat('Admin', 1)], 'Admin');
check(r.ownerLevelBefore === 4 && r.ownerLevelAfter === 5 && r.coinsEarned === 250 && r.ownerPlayed, 'owner reaching level 5 earns 250 coins');

reset();
store.set(STATS_STORAGE_KEY, JSON.stringify({ 'p:ravi': { name: 'Ravi', xp: 690, games: 7, wins: 6 } }));
r = recordMatch([seat('Ravi', 1), seat('Admin', 2)], 'Admin');
check(r.coinsEarned === 0, 'a friend reaching level 5 earns no coins');

reset();
recordMatch([seat('Admin', 1)], 'Admin');
const before = getOwnerLevel('Admin');
check(getOwnerLevel('Harsh').level === before.level && getOwnerLevel('Harsh').xpIntoLevel === before.xpIntoLevel, 'renaming the profile keeps the level');
const renamed = getLeaderboard('Harsh').find(row => row.isOwner);
check(!!renamed && renamed.name === 'Harsh', 'leaderboard shows the owner under the new name');

reset();
recordMatch([seat('Ravi', 1), seat('ravi', 3), seat('Admin', 2)], 'Admin');
s = loadStats();
check(s['p:ravi']?.xp === 100 && s['p:ravi'].games === 1, 'two seats with the same name count once, with the better result');

reset();
r = recordMatch([seat('Ravi', 1), seat('Amit', 2)], 'Admin');
check(r.ownerPlayed === false && r.coinsEarned === 0, 'owner not in the match: no coins');

reset();
store.set(STATS_STORAGE_KEY, '{bad');
check(JSON.stringify(loadStats()) === '{}', 'broken saved data falls back to empty');

reset();
recordMatch([seat('Ravi', 1), seat('Admin', 2), seat('Amit', 3)], 'Admin');
recordMatch([seat('Ravi', 1), seat('Admin', 2)], 'Admin');
const board = getLeaderboard('Admin');
check(board.map(b => b.name).join(',') === 'Ravi,Admin,Amit' && board[0].level === 2, 'leaderboard is sorted by XP, highest first');

reset();
recordMatch([seat('constructor', 1), seat('__proto__', 2), seat('Admin', 3)], 'Admin');
s = loadStats();
check(getLeaderboard('Admin').map(b => b.name).sort().join(',') === 'Admin,__proto__,constructor', 'names like constructor and __proto__ are stored like any other');
check(({} as any).xp === undefined, 'no stats leak onto Object.prototype');

reset();
recordMatch([seat('__owner__', 1), seat('Admin', 2)], 'Admin');
const ownerRow = getLeaderboard('Admin').find(r => r.isOwner);
check(ownerRow?.xp === 30, 'a friend named __owner__ cannot write to the owner record');

console.log('\n🎉 All player stats checks passed!');
