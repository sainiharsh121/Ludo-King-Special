import assert from 'node:assert';
import { xpToNext, levelInfo, matchXp, levelRewardCoins, LEVEL_REWARD_EVERY, LEVEL_REWARD_COINS } from '../src/utils/levels';

console.log('--- TEST SUITE: Level math ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

check(LEVEL_REWARD_EVERY === 5 && LEVEL_REWARD_COINS === 250, 'reward is 250 coins every 5 levels');
check(xpToNext(1) === 100 && xpToNext(2) === 150 && xpToNext(5) === 300, 'XP to next level grows by 50 each level');
check(same(levelInfo(0), { level: 1, xpIntoLevel: 0, xpForNext: 100 }), 'a new player is level 1 with 0 XP');
check(levelInfo(99).level === 1, '99 XP is still level 1');
check(same(levelInfo(100), { level: 2, xpIntoLevel: 0, xpForNext: 150 }), '100 XP reaches level 2');
check(levelInfo(700).level === 5, '700 XP reaches level 5');
check(levelInfo(-5).level === 1 && levelInfo(NaN).level === 1, 'negative or invalid XP counts as 0');
check(matchXp(1, false) === 100, 'a win gives 100 XP');
check(matchXp(2, false) === 30 && matchXp(4, false) === 30 && matchXp(null, false) === 30, 'any other finish gives 30 XP');
check(matchXp(1, true) === 0, 'leaving the match gives no XP');
check(levelRewardCoins(4, 5) === 250, 'reaching level 5 pays 250 coins');
check(levelRewardCoins(5, 6) === 0 && levelRewardCoins(5, 5) === 0, 'other levels pay nothing');
check(levelRewardCoins(4, 11) === 500, 'jumping past 5 and 10 pays both');

console.log('\n🎉 All level math checks passed!');
