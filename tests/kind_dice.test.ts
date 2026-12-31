import fs from 'fs';
import { createPRNG } from '../src/engine/rng';
import { createPawns } from '../src/utils/gameRulesEngine';
import {
  createDiceMemory,
  getFinishRowExactRoll,
  getOpeningRoll,
  isLockedOut,
  rollBalancedDie,
  rollLudoDie,
  rollSnakeDie,
  type RollContext,
} from '../src/utils/kindDice';
import type { GameMode, GameRules, Player } from '../src/types/ludo';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
}

const mk = (steps: number[], corridor: boolean[] = [], id = 'p'): Player => ({
  id, name: 'P', color: 'RED', avatar: '', hasCaptured: false,
  consecutiveSixes: 0, rank: null, isActive: true,
  pawns: createPawns('RED').map((p, i) => ({
    ...p, step: steps[i], isHome: steps[i] >= 56, inHomeCorridor: corridor[i] ?? false,
  })),
});

const rng = createPRNG(20261224);
const N = 60000;
const near = (p: number, expected: number) => Math.abs(p - expected) < 0.01;
const pct = (p: number) => `${(p * 100).toFixed(1)}%`;
const same = (got: Iterable<number>, want: number[]) => [...new Set(got)].sort().join() === want.join();

console.log('--- READING THE BOARD ---');
assert(isLockedOut(mk([-1, -1, -1, -1])), 'all tokens in yard -> locked out');
assert(!isLockedOut(mk([0, -1, -1, -1])), 'one token out -> not locked out');
assert(isLockedOut(mk([56, 56, -1, -1])), 'finished tokens + rest in yard -> locked out');
assert(!isLockedOut(mk([56, 56, 56, 56])), 'everyone finished -> not locked out');
const six = { openOnSixOnly: true, pawnUnlock: 'SIX' } as const;
const five = { openOnSixOnly: false, pawnUnlock: 'FIVE' } as const;
assert(getOpeningRoll(six) === 6 && getOpeningRoll(five) === 5, 'opening number follows the unlock rule');
assert(getOpeningRoll({ openOnSixOnly: false, pawnUnlock: 'ONE_OR_SIX' }) === 6, 'opening number prefers 6 for one-or-six');
const last = [false, false, false, true];
assert(getFinishRowExactRoll(mk([56, 56, 56, 53], last)) === 3, 'last token at step 53 needs exactly 3');
assert(getFinishRowExactRoll(mk([56, 56, 40, 53], last)) === null, 'not the last token -> no finish rule');
assert(getFinishRowExactRoll(mk([56, 56, 56, 40])) === null, 'not in the finish row yet -> no finish rule');
assert(getFinishRowExactRoll(mk([56, 56, 56, 56])) === null, 'everything finished -> no finish rule');
assert(getFinishRowExactRoll(mk([-1, 52, 10, 54], [false, true, false, true]), 'QUICK_MODE') === 2, 'Quick Mode: the most advanced token in the finish row counts');

console.log('--- SIX GUARANTEE + DOUBLE SIX (normal play) ---');
{
  const memory = createDiceMemory();
  const seat = mk([10, 20, -1, -1]);
  const gaps: number[] = [];
  const maxRow = { value: 0 };
  let sinceSix = 0, sixes = 0, afterSix = 0, doubles = 0, prev = 0;
  for (let i = 0; i < N; i++) {
    const firstSix = seat.consecutiveSixes === 1;
    const roll = rollLudoDie(memory, seat, seat, six, 'PASS_N_PLAY', rng);
    sinceSix++;
    if (firstSix && prev === 6) { afterSix++; if (roll === 6) doubles++; }
    if (roll === 6) { sixes++; gaps.push(sinceSix); sinceSix = 0; seat.consecutiveSixes++; } else seat.consecutiveSixes = 0;
    maxRow.value = Math.max(maxRow.value, seat.consecutiveSixes);
    prev = roll;
  }
  assert(same(gaps, [1, 2, 3, 4, 5, 6]), 'a six always comes by the 6th roll, and not always on the same one');
  assert(near(doubles / afterSix, 1 / 6), `a six right after a six is a plain 1/6 (${pct(doubles / afterSix)})`);
  assert(maxRow.value === 2, 'never three sixes in a row');
  assert(sixes / N > 0.22 && sixes / N < 0.28, `sixes are about 25% of rolls (${pct(sixes / N)})`);
}

console.log('--- OPENING THE FIRST TOKEN ---');
const opensAfter = (rules: Pick<GameRules, 'openOnSixOnly' | 'pawnUnlock'>, face: number) => {
  const waits: number[] = [];
  for (let g = 0; g < 5000; g++) {
    const memory = createDiceMemory();
    const seat = mk([-1, -1, -1, -1]);
    let n = 1;
    while (rollLudoDie(memory, seat, seat, rules, 'PASS_N_PLAY', rng) !== face) n++;
    waits.push(n);
  }
  return waits;
};
assert(same(opensAfter(six, 6), [1, 2, 3]), 'unlock 6: the first token opens by the 3rd roll');
assert(same(opensAfter(five, 5), [1, 2, 3]), 'unlock 5: the opening 5 comes by the 3rd roll');
{
  const memory = createDiceMemory();
  const seat = mk([10, -1, -1, -1]);
  const waits: number[] = [];
  for (let g = 0; g < 3000; g++) {
    seat.pawns[0].step = 10;
    rollLudoDie(memory, seat, seat, five, 'PASS_N_PLAY', rng);
    seat.pawns[0].step = -1; // captured: locked out again in the middle of the match
    let n = 1;
    while (rollLudoDie(memory, seat, seat, five, 'PASS_N_PLAY', rng) !== 5) n++;
    waits.push(n);
  }
  assert(same(waits, [1, 2, 3]), 'after losing every token the guarantee starts again');
}

console.log('--- FINISH ROW ---');
const finishAfter = (player: Player, mode: GameMode, seatOf: (n: number) => Player = () => player) => {
  const waits: number[] = [];
  const exact = getFinishRowExactRoll(player, mode)!;
  for (let g = 0; g < 9000; g++) {
    const memory = createDiceMemory();
    let n = 1;
    while (rollLudoDie(memory, seatOf(n), player, six, mode, rng) !== exact) n++;
    waits.push(n);
  }
  return waits;
};
for (let step = 51; step <= 55; step++) {
  const waits = finishAfter(mk([56, 56, 56, step], last), 'PASS_N_PLAY');
  const shares = [3, 4, 5].map(n => waits.filter(w => w === n).length / waits.length);
  assert(same(waits, [3, 4, 5]) && shares.every(s => Math.abs(s - 1 / 3) < 0.03), `step ${step}: the winning ${56 - step} comes on roll 3, 4 or 5, equally often`);
}
{
  // One box before the finish row a 6 goes straight home, so it is a winning number too
  const waits = finishAfter(mk([56, 56, 56, 50]), 'PASS_N_PLAY');
  assert(same(waits, [3, 4, 5]), 'step 50: the winning 6 comes on roll 3, 4 or 5, never earlier');
  assert(same(finishAfter({ ...mk([-1, 10, 50, -1]), hasCaptured: true }, 'QUICK_MODE'), [3, 4, 5]), 'Quick Mode, step 50: the six guarantee cannot bring the winning 6 early');
  assert(getFinishRowExactRoll(mk([-1, 10, 50, -1]), 'QUICK_MODE', true) === null, 'home still locked (no capture yet): step 50 is not a finish');
  assert(getFinishRowExactRoll({ ...mk([-1, 10, 50, -1]), hasCaptured: true }, 'QUICK_MODE', true) === 6, 'home unlocked: step 50 needs a 6');
}
assert(same(finishAfter(mk([-1, 10, 52, -1], [false, false, true, false]), 'QUICK_MODE'), [3, 4, 5]), 'Quick Mode: the winning number comes on roll 3, 4 or 5');
{
  const owner = mk([56, 56, 56, 53], last, 'owner');
  const partner = mk([56, 56, 56, 56], [], 'partner');
  assert(same(finishAfter(owner, 'TEAM_UP', n => (n % 2 ? partner : owner)), [3, 4, 5]), 'Team Up: rolls by a finished partner count for the same token');
}

console.log('--- PRIORITIES ---');
{
  const ctx: RollContext = { seatId: 's', sixesInRow: 2, blockThirdSix: false, sixTarget: [3, 4], openingRoll: null, finishRoll: 6, pauseSix: true };
  const memory = createDiceMemory();
  memory.finish.s = { rolls: 9, target: 3 };
  const rolls = Array.from({ length: 500 }, () => rollBalancedDie(memory, ctx, rng));
  assert(!rolls.includes(6), 'a winning 6 is not forced as a third six in a row');
  assert(rollBalancedDie(memory, { ...ctx, sixesInRow: 0 }, rng) === 6, '... and comes on the next allowed roll');
}

console.log('--- SNAKES & LADDERS ---');
const token = { position: 30, skipNext: false, sixesInRow: 0, mustRollOne: false };
const snakeWaits = (player: typeof token, face: number) => Array.from({ length: 5000 }, () => {
  const memory = createDiceMemory();
  let n = 1;
  while (rollSnakeDie(memory, 0, player, rng) !== face) n++;
  return n;
});
assert(same(snakeWaits({ ...token, position: 0, mustRollOne: true }, 1), [1, 2, 3]), 'the entering 1 comes by the 3rd roll');
assert(same(snakeWaits(token, 6), [1, 2, 3, 4]), 'a six comes by the 4th roll');
for (let position = 94; position <= 99; position++) {
  assert(same(snakeWaits({ ...token, position }, 100 - position), [3, 4, 5]), `square ${position}: the winning ${100 - position} comes on roll 3, 4 or 5`);
}
{
  const memory = createDiceMemory();
  const frozen = { ...token, skipNext: true };
  const faces = Array.from({ length: 300 }, () => rollSnakeDie(memory, 0, frozen, rng));
  assert(Object.keys(memory.six).length === 0 && same(faces, [1, 2, 3, 4, 5, 6]), 'a frozen turn is a plain roll and is not counted');
}

const screen = fs.readFileSync('src/components/SnakeGameScreen.tsx', 'utf8');
assert(/rollSnakeDie\(diceMemory\.current, game\.current/.test(screen) && !/rng\.d6\(\)/.test(screen), 'the snake game rolls through the shared dice rules');
assert((screen.match(/createDiceMemory\(\)/g) ?? []).length === 2, 'a rematch resets the snake dice counters');

console.log('\nALL DICE BALANCING TESTS PASSED');
