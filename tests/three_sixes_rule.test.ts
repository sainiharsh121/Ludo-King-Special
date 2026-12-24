import fs from 'fs';
import path from 'path';
import { createPRNG } from '../src/engine/rng';
import { createDiceMemory, rollLudoDie } from '../src/utils/kindDice';
import { createPawns } from '../src/utils/gameRulesEngine';
import type { Player } from '../src/types/ludo';

/**
 * Regression: "three consecutive sixes can never appear" (Classic / all modes).
 *
 * Root cause that was fixed: when exactly one token was movable, handleRollDice auto-moved it from a
 * setTimeout closure holding the PRE-roll `players` snapshot. animateAndApplyMove then wrote that stale
 * snapshot back with setPlayers(), reverting `consecutiveSixes` to its old value, so the 3rd-six guard
 * (two sixes already rolled -> roll 1..5, now in utils/kindDice) was never reached.
 */

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`❌ FAIL: ${name}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

console.log('--- TEST SUITE: Three Consecutive Sixes Guard (stale-state regression) ---');

const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

check(
  'animateAndApplyMove accepts the fresh post-roll six count',
  /animateAndApplyMove\s*=\s*async\s*\(pawnId: number, roll: number, sixesInRowAfterRoll\?: number\)/.test(app)
);
check(
  'auto-move path passes the fresh count (currentSixes) instead of relying on the stale snapshot',
  /animateAndApplyMove\(legalPawns\[0\]\.id, roll, currentSixes\)/.test(app)
);
check(
  "active player's consecutiveSixes is re-applied before setPlayers(updatedPlayers)",
  /preservedSixes\s*=\s*sixesInRowAfterRoll \?\? activePlayer\.consecutiveSixes/.test(app) &&
    /consecutiveSixes: preservedSixes/.test(app)
);
check(
  'the app rolls through rollLudoDie with the active player (its six count)',
  /rollLudoDie\(diceMemoryRef\.current, activePlayer, rollingFor, rules, gameMode, appRng\)/.test(app)
);
{
  const rng = createPRNG(7);
  const seat = {
    id: 'p', name: 'P', color: 'RED', avatar: '', hasCaptured: false, consecutiveSixes: 2,
    rank: null, isActive: true, pawns: createPawns('RED', true),
  } as Player;
  const memory = createDiceMemory();
  const faces = new Set<number>();
  for (let i = 0; i < 5000; i++) faces.add(rollLudoDie(memory, seat, seat, { openOnSixOnly: true }, 'PASS_N_PLAY', rng));
  check('roll generator gives only 1..5 once two sixes are already rolled', !faces.has(6) && faces.size === 5);
}

// Behavioural model of the counter across a turn: 6, 6, then the guard must prevent a 3rd six.
function nextSixes(prev: number, roll: number) {
  return roll === 6 ? prev + 1 : 0;
}
function rollWithGuard(sixesInRow: number, draw: number /* 1..6 raw */): number {
  return sixesInRow >= 2 ? ((draw - 1) % 5) + 1 : draw;
}

let sixes = 0;
let rolls: number[] = [];
for (const raw of [6, 6, 6, 6]) {
  const r = rollWithGuard(sixes, raw);
  rolls.push(r);
  sixes = nextSixes(sixes, r);
  if (sixes === 0) break;
}
check('counter model: 6,6 then forced non-six ends the chain (never 6,6,6)', rolls.length === 3 && rolls[2] !== 6 && rolls[0] === 6 && rolls[1] === 6);

console.log(`🎉 ALL THREE-SIXES GUARD TESTS PASSED (${passed})`);
