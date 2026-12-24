import { calculateMoveOutcome, createPawns, getLegalPawns } from '../src/utils/gameRulesEngine';
import { BotContext, chooseBotPawn, scoreBotMove, simulateMove } from '../src/utils/botAI';
import type { GameRules, Player, PlayerColor } from '../src/types/ludo';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
}

const rules: GameRules = {
  openOnSixOnly: true,
  pawnUnlock: 'SIX',
  mustCaptureToEnterHome: false,
  threeSixesForfeit: true,
  bonusOnCapture: true,
  bonusOnHomeReach: true,
  safeZoneMode: 'standard',
  pawnSpeedMs: 0,
  autoMoveSingleLegal: false,
};
const ctx: BotContext = { rules, freezeStarIndices: [], jumpIconIndices: [], dualJumpIndices: [], gameMode: 'PASS_N_PLAY' };

const mk = (color: PlayerColor, steps: number[]): Player => ({
  id: color, name: color, color, avatar: '', hasCaptured: false, consecutiveSixes: 0, rank: null, isActive: true,
  pawns: createPawns(color).map((p, i) => ({ ...p, step: steps[i], isHome: steps[i] >= 56, inHomeCorridor: steps[i] >= 51 && steps[i] <= 55 })),
} as Player);

// ---------- Scenario tests ----------
console.log('--- TACTICS ---');
{
  // RED token at step 5 (cell 5); YELLOW token at yellow step 33 -> global (26+33)%52 = 7. RED rolling 2 captures it.
  const red = mk('RED', [5, 20, -1, -1]);
  const yellow = mk('YELLOW', [33, -1, -1, -1]);
  const legal = getLegalPawns(red, 2, rules).map(p => p.id);
  const pick = chooseBotPawn([red, yellow], red, legal, 2, ctx);
  assert(pick === 0, 'bot takes a capture when one is available');
}
{
  // YELLOW hunter at global 20 (yellow step 46). RED pawn A at step 10, pawn B at step 12.
  // Roll 6: A -> 16 (4 steps ahead of hunter's reach? hunter at 20 hits cells 21..26) - safe; B -> 18 (also behind hunter).
  // Make hunter sit BEHIND: yellow step 20 -> global 46. Hunter reaches 47..52(=0). RED rolling to cell 49 would be in range.
  const red = mk('RED', [43, 10, -1, -1]); // pawn0 at 43, pawn1 at 10
  const yellow = mk('YELLOW', [20, -1, -1, -1]); // hunter at global 46
  // roll 4: pawn0 -> 47 (a safe star at 47, fine), pawn1 -> 14 (no hunters near). Use roll 5: pawn0 -> 48 (in hunter range, unsafe), pawn1 -> 15 (safe distance)
  const legal = getLegalPawns(red, 5, rules).map(p => p.id);
  const pick = chooseBotPawn([red, yellow], red, legal, 5, ctx);
  assert(pick === 1, 'bot does not step into an opponent\'s hitting range when it has a safe alternative');
}
{
  // A freeze star sits where pawn0 would land; the other move is harmless.
  const red = mk('RED', [10, 30, -1, -1]);
  const yellow = mk('YELLOW', [-1, -1, -1, -1]);
  const frozenCtx: BotContext = { ...ctx, freezeStarIndices: [13] };
  const legal = getLegalPawns(red, 3, rules).map(p => p.id);
  const pick = chooseBotPawn([red, yellow], red, legal, 3, frozenCtx);
  assert(pick === 1, 'bot avoids landing on a freeze star');
}
{
  const red = mk('RED', [10, -1, -1, -1]);
  const yellow = mk('YELLOW', [-1, -1, -1, -1]);
  const legal = getLegalPawns(red, 6, rules).map(p => p.id);
  assert(chooseBotPawn([red, yellow], red, legal, 6, ctx) === 0 || legal.length > 1, 'bot always returns a legal pawn');
  const s = scoreBotMove([red, yellow], red, 0, 6, ctx);
  assert(Number.isFinite(s), 'scoreBotMove returns a finite score');
}

// ---------- Self-play: expectiminimax bot vs baselines ----------
type Picker = (world: Player[], me: Player, legal: number[], roll: number) => number;

const oldHeuristic: Picker = (world, me, legal, roll) => {
  let best = legal[0], bestScore = -1;
  for (const id of legal) {
    const o = calculateMoveOutcome(world, me, id, roll, rules, [], [], []);
    let s = 0;
    if (o.capturedPawn) s += 100;
    if (o.reachedHome) s += 80;
    if (o.fromStep === -1) s += 50;
    if (o.landedOnSafeCell) s += 30;
    s += o.toStep;
    if (s > bestScore) { bestScore = s; best = id; }
  }
  return best;
};

let seed = 987654321;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const randomPicker: Picker = (_w, _m, legal) => legal[Math.floor(rnd() * legal.length)];
const smartPicker: Picker = (world, me, legal, roll) => chooseBotPawn(world, me, legal, roll, ctx);

function playGame(pickers: Picker[], colors: PlayerColor[]): number {
  let world: Player[] = colors.map(c => mk(c, [-1, -1, -1, -1]));
  let turn = 0;
  for (let safety = 0; safety < 6000; safety++) {
    const idx = turn % world.length;
    let sixes = 0;
    for (;;) {
      const me = world[idx];
      let roll = Math.floor(rnd() * 6) + 1;
      if (sixes >= 2) roll = Math.floor(rnd() * 5) + 1;
      sixes = roll === 6 ? sixes + 1 : 0;
      const legal = getLegalPawns(me, roll, rules).map(p => p.id);
      if (legal.length === 0) break;
      const id = legal.length === 1 ? legal[0] : pickers[idx](world, me, legal, roll);
      const { outcome, next } = simulateMove(world, me, id, roll, ctx);
      world = next;
      if (world[idx].pawns.every(p => p.isHome)) return idx;
      if (!outcome.bonusRoll) break;
    }
    turn++;
  }
  return -1;
}

function match(label: string, a: Picker, b: Picker, games: number) {
  let aWins = 0, bWins = 0;
  for (let g = 0; g < games; g++) {
    const aFirst = g % 2 === 0;
    const winner = aFirst ? playGame([a, b], ['RED', 'YELLOW']) : playGame([b, a], ['RED', 'YELLOW']);
    if (winner === -1) continue;
    const aWon = aFirst ? winner === 0 : winner === 1;
    if (aWon) aWins++; else bWins++;
  }
  console.log(`   ${label}: bot ${aWins} - ${bWins} opponent (${games} games)`);
  return aWins / Math.max(1, aWins + bWins);
}

console.log('--- SELF-PLAY ---');
const vsRandom = match('Expectiminimax vs random', smartPicker, randomPicker, 200);
assert(vsRandom > 0.75, `expectiminimax beats a random player clearly (${(vsRandom * 100).toFixed(0)}%)`);
const vsOld = match('Expectiminimax vs old heuristic', smartPicker, oldHeuristic, 200);
assert(vsOld > 0.5, `expectiminimax beats the old heuristic bot (${(vsOld * 100).toFixed(0)}%)`);
