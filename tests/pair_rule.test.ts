import assert from 'node:assert';
import { calculateMoveOutcome } from '../src/utils/gameRulesEngine';
import { GameRules, Player, PlayerColor } from '../src/types/ludo';

const rules: GameRules = {
  openOnSixOnly: true,
  mustCaptureToEnterHome: false,
  threeSixesForfeit: true,
  bonusOnCapture: true,
  bonusOnHomeReach: true,
  safeZoneMode: 'standard',
  pawnSpeedMs: 140,
  autoMoveSingleLegal: true,
};

function player(color: PlayerColor, steps: number[]): Player {
  return {
    id: `p-${color}`,
    name: color,
    color,
    tokenColorHex: '#3a72db',
    tokenId: 'pin',
    avatar: '🦁',
    pawns: [0, 1, 2, 3].map(id => ({ id, color, step: steps[id] ?? -1, isHome: false })),
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  };
}

console.log('--- TEST SUITE: Pair rule (2 tokens + opponent share a box) ---');

// RED step 5 = global 5. GREEN step 43 = global 4, step 44 = global 5.
{
  const red = player('RED', [5]);
  const green = player('GREEN', [43]);
  const o = calculateMoveOutcome([red, green], green, 0, 1, rules);
  assert.ok(o.capturedPawn, 'a single token is still captured');
  console.log('✅ PASS: a single token on a normal box is still captured');
}
{
  const red = player('RED', [5, 5]);
  const green = player('GREEN', [43]);
  const o = calculateMoveOutcome([red, green], green, 0, 1, rules);
  assert.strictEqual(o.capturedPawn, null);
  assert.strictEqual(o.toStep, 44);
  console.log('✅ PASS: landing on a pair captures nothing, the opponent joins the box');
}
{
  const red = player('RED', [5, 5]);
  const green = player('GREEN', [44]);
  const o = calculateMoveOutcome([red, green], red, 0, 2, rules);
  assert.deepStrictEqual(o.leftBehindCapturedPawn, { playerColor: 'RED', pawnId: 1, step: 5, killerColor: 'GREEN' });
  console.log('✅ PASS: moving one token of the pair away kills the token left with the opponent');
}
{
  const red = player('RED', [5, 5, 5]);
  const green = player('GREEN', [44]);
  const o = calculateMoveOutcome([red, green], red, 0, 2, rules);
  assert.strictEqual(o.leftBehindCapturedPawn, null);
  console.log('✅ PASS: with 3 tokens on the box, 2 stay behind as a pair and nobody is killed');
}
{
  const red = player('RED', [5, 5]);
  const o = calculateMoveOutcome([red, player('GREEN', [])], red, 0, 2, rules);
  assert.strictEqual(o.leftBehindCapturedPawn, null);
  console.log('✅ PASS: splitting a pair with no opponent on the box kills nothing');
}
{
  // RED step 8 = global 8 (safe star); GREEN step 47 = global 8
  const red = player('RED', [8, 8]);
  const green = player('GREEN', [47]);
  const o = calculateMoveOutcome([red, green], red, 0, 2, rules);
  assert.strictEqual(o.leftBehindCapturedPawn, null);
  console.log('✅ PASS: on a safe box the lone token is not killed');
}
