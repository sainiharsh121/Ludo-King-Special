import { GameMode, GameRules, Pawn, Player } from '../types/ludo';
import { calculateMoveOutcome, getLegalPawns, isPlayerFinished, MoveOutcome } from './gameRulesEngine';
import { isSafeGlobalCell, stepToGlobalIndex } from './boardCoordinates';

/**
 * Pass N Play bot brain: Expectiminimax.
 *
 * Plain minimax assumes both sides only make choices. Ludo has dice, so the tree has 3 kinds of nodes:
 *
 *   MAX     the bot picks the pawn that gives the best value for the bot
 *   CHANCE  the dice: value = average over the 6 faces (each 1/6)
 *   MIN     an opponent picks the pawn that is WORST for the bot (we assume they play well)
 *
 * Search for one bot decision (depth 2 plies + dice):
 *
 *   MAX (bot pawn) -> CHANCE (opponent roll 1..6) -> MIN (opponent pawn) -> evaluate()
 *
 * If the bot's move earns a bonus roll (6 / capture / home) the bot moves again, so instead of the
 * opponent layer we get  CHANCE (bot roll) -> MAX (bot pawn) -> evaluate().
 */

export interface BotContext {
  rules: GameRules;
  freezeStarIndices: number[];
  jumpIconIndices: number[];
  dualJumpIndices: number[];
  gameMode: GameMode;
}

/** Evaluation weights (all in "steps" so they are comparable with plain progress). */
export const BOT_WEIGHTS = {
  /** Value of a token that is out of the yard and on the board (it can finally move). */
  tokenOnBoard: 6,
  /** Extra value of a token that reached home. */
  tokenHome: 12,
  /** Bonus for standing on a safe cell (only counted for tokens that are being hunted). */
  safeCell: 4,
  /** A token that is hit loses its whole progress; scaled by the chance that it gets hit. */
  dangerScale: 1.0,
  /** How much the opponents' progress matters compared to our own. */
  opponentScale: 0.6,
  /** Value of an extra roll. */
  bonusRoll: 5,
  /** Small expected gain from landing on a forward-only (yellow) jump icon. */
  yellowJump: 2,
  /** Landing on a freeze star freezes our own token for a turn and makes it capturable. */
  freezePenalty: 14,
};

const ROLLS = [1, 2, 3, 4, 5, 6] as const;

type World = Player[];

const isTeammate = (a: Player, b: Player): boolean =>
  a.color === b.color || Boolean(a.team && b.team && a.team === b.team);

const onTrack = (p: Pawn): boolean =>
  !p.isHome && p.step >= 0 && (p.step <= 50 || (p.step === 51 && p.inHomeCorridor !== true));

const pawnValue = (p: Pawn): number => {
  if (p.isHome || p.step >= 56) return 56 + BOT_WEIGHTS.tokenHome;
  if (p.step < 0) return 0;
  return p.step + BOT_WEIGHTS.tokenOnBoard;
};

/** Apply a (deterministic, jump-free) move to a copy of the world. */
function applyMove(
  world: World,
  moverColor: Player['color'],
  pawnId: number,
  outcome: MoveOutcome,
  rules: GameRules
): World {
  const captured = outcome.capturedPawn;
  const mover = world.find(p => p.color === moverColor)!;
  const pawn = mover.pawns[pawnId];
  const mustCircle = Boolean(
    (rules.mustCaptureToEnterHome && !mover.hasCaptured && pawn.inHomeCorridor !== true) ||
      (pawn.inHomeCorridor === false && pawn.step === 51)
  );
  const toStep = outcome.toStep;
  const enteredCorridor = !mustCircle && toStep >= 51 && toStep <= 55;
  const leftBehind = outcome.leftBehindCapturedPawn;
  return world.map(p => {
    if (p.color === moverColor) {
      return {
        ...p,
        hasCaptured: p.hasCaptured || Boolean(captured),
        pawns: p.pawns.map(pw =>
          leftBehind && pw.id === leftBehind.pawnId
            ? { ...pw, step: -1, isHome: false, inHomeCorridor: false, isFrozen: false, frozenTurnsLeft: 0 }
            : pw.id === pawnId
            ? {
                ...pw,
                step: toStep,
                isHome: toStep === 56 && !mustCircle,
                inHomeCorridor: enteredCorridor,
                isFrozen: outcome.landedOnFreezeStar ? true : pw.isFrozen,
                frozenTurnsLeft: outcome.landedOnFreezeStar ? 1 : pw.frozenTurnsLeft,
              }
            : pw
        ),
      };
    }
    const isKiller = Boolean(leftBehind && p.color === leftBehind.killerColor);
    if (captured && p.color === captured.playerColor) {
      return {
        ...p,
        hasCaptured: p.hasCaptured || isKiller,
        pawns: p.pawns.map(pw =>
          pw.id === captured.pawnId ? { ...pw, step: -1, isHome: false, inHomeCorridor: false, isFrozen: false, frozenTurnsLeft: 0 } : pw
        ),
      };
    }
    if (isKiller) return { ...p, hasCaptured: true };
    return p;
  });
}

/** Chance (0..1) that at least one of `hunters`' pawns can hit a token standing on global cell `cell` next turn. */
function hitChance(world: World, owner: Player, pawn: Pawn, cell: number, rules: GameRules): number {
  const frozen = pawn.isFrozen === true;
  if (!frozen && isSafeGlobalCell(cell, rules.safeZoneMode)) return 0;
  const reachingRolls = new Set<number>();
  for (const hunter of world) {
    if (hunter.rank !== null || isTeammate(hunter, owner)) continue;
    for (const h of hunter.pawns) {
      if (!onTrack(h)) continue;
      const hCell = stepToGlobalIndex(hunter.color, h.step);
      if (hCell === null) continue;
      const dist = (cell - hCell + 52) % 52;
      if (dist >= 1 && dist <= 6) reachingRolls.add(dist);
    }
  }
  return reachingRolls.size / 6;
}

/**
 * Static evaluation from `me`'s point of view (higher = better for the bot and its team).
 *  + own progress (and tokens on board / home)
 *  - opponents' progress (scaled)
 *  - expected loss from own tokens that opponents can hit next turn
 *  + expected gain from our tokens that threaten opponent tokens
 */
export function evaluate(world: World, me: Player, rules: GameRules): number {
  let mine = 0;
  let theirs = 0;
  let theirCount = 0;
  let danger = 0;
  let safe = 0;
  let threat = 0;

  for (const p of world) {
    const friendly = isTeammate(p, me);
    let sum = 0;
    for (const pw of p.pawns) {
      sum += pawnValue(pw);
      if (friendly && onTrack(pw)) {
        const cell = stepToGlobalIndex(p.color, pw.step);
        if (cell !== null) {
          const chance = hitChance(world, p, pw, cell, rules);
          // Losing the token costs its whole progress.
          danger += chance * pawnValue(pw) * BOT_WEIGHTS.dangerScale;
          if (chance === 0 && isSafeGlobalCell(cell, rules.safeZoneMode)) safe += BOT_WEIGHTS.safeCell;
        }
      }
      if (!friendly && onTrack(pw)) {
        const cell = stepToGlobalIndex(p.color, pw.step);
        if (cell !== null) {
          // How many of OUR tokens could land on this opponent token next turn?
          const rolls = new Set<number>();
          for (const f of world) {
            if (!isTeammate(f, me)) continue;
            for (const fw of f.pawns) {
              if (!onTrack(fw)) continue;
              const fCell = stepToGlobalIndex(f.color, fw.step);
              if (fCell === null) continue;
              const dist = (cell - fCell + 52) % 52;
              if (dist >= 1 && dist <= 6) rolls.add(dist);
            }
          }
          const vulnerable = pw.isFrozen === true || !isSafeGlobalCell(cell, rules.safeZoneMode);
          if (vulnerable) threat += (rolls.size / 6) * pawnValue(pw) * 0.5;
        }
      }
    }
    if (friendly) mine += sum;
    else {
      theirs += sum;
      theirCount++;
    }
  }

  const oppAvg = theirCount > 0 ? theirs / theirCount : 0;
  return mine - BOT_WEIGHTS.opponentScale * oppAvg - danger + safe + threat;
}

const legalMovesFor = (_world: World, player: Player, roll: number, rules: GameRules): Pawn[] =>
  getLegalPawns(player, roll, rules);

/** Immediate (non-search) bonus of a candidate move that the jump-free simulation cannot see. */
function moveBonus(outcome: MoveOutcome): number {
  let bonus = 0;
  if (outcome.landedOnFreezeStar) bonus -= BOT_WEIGHTS.freezePenalty;
  if (outcome.bonusRoll) bonus += BOT_WEIGHTS.bonusRoll;
  return bonus;
}

/** Outcome without random jumps so the search is deterministic. Jump value is added as a small heuristic. */
export function simulateMove(world: World, mover: Player, pawnId: number, roll: number, ctx: BotContext) {
  const outcome = calculateMoveOutcome(world, mover, pawnId, roll, ctx.rules, ctx.freezeStarIndices, [], []);
  const next = applyMove(world, mover.color, pawnId, outcome, ctx.rules);
  return { outcome, next };
}

/** Value (for `me`) of the best move the bot can make with `roll` in `world`. Used after a bonus roll. */
function maxNode(world: World, me: Player, roll: number, ctx: BotContext): number {
  const mover = world.find(p => p.color === me.color)!;
  const legal = legalMovesFor(world, mover, roll, ctx.rules);
  if (legal.length === 0) return evaluate(world, me, ctx.rules);
  let best = -Infinity;
  for (const pw of legal) {
    const { outcome, next } = simulateMove(world, mover, pw.id, roll, ctx);
    const v = evaluate(next, me, ctx.rules) + moveBonus(outcome);
    if (v > best) best = v;
  }
  return best;
}

/**
 * CHANCE + MIN layers: every opponent rolls (average over 1..6) and picks the move that is worst for `me`.
 * Opponents are averaged (each one moves, in turn, before the bot plays again).
 */
function opponentsReply(world: World, me: Player, ctx: BotContext): number {
  const opponents = world.filter(p => !isTeammate(p, me) && p.rank === null && !isPlayerFinished(p, ctx.gameMode));
  if (opponents.length === 0) return evaluate(world, me, ctx.rules);

  let total = 0;
  for (const opp of opponents) {
    let expected = 0;
    for (const roll of ROLLS) {
      const legal = legalMovesFor(world, opp, roll, ctx.rules);
      if (legal.length === 0) {
        expected += evaluate(world, me, ctx.rules);
        continue;
      }
      let worst = Infinity; // MIN node: the opponent hurts us as much as he can
      for (const pw of legal) {
        const { next } = simulateMove(world, opp, pw.id, roll, ctx);
        const v = evaluate(next, me, ctx.rules);
        if (v < worst) worst = v;
      }
      expected += worst;
    }
    total += expected / ROLLS.length; // CHANCE node: each face 1/6
  }
  return total / opponents.length;
}

/** Score of playing `pawnId` with `roll` for the bot. */
export function scoreBotMove(world: World, me: Player, pawnId: number, roll: number, ctx: BotContext): number {
  const mover = world.find(p => p.color === me.color)!;
  const { outcome, next } = simulateMove(world, mover, pawnId, roll, ctx);
  let value = moveBonus(outcome);

  // Jump icons are disabled in the simulation (their roll is random), so value them here:
  // a yellow (forward-only) icon is a free +1..+5; a red one averages out to 0.
  const target = outcome.toStep >= 0 && outcome.toStep <= 51 ? stepToGlobalIndex(mover.color, outcome.toStep) : null;
  if (target !== null && ctx.jumpIconIndices.includes(target) && !ctx.dualJumpIndices.includes(target)) {
    value += BOT_WEIGHTS.yellowJump;
  }

  if (outcome.bonusRoll) {
    // The bot moves again: CHANCE (own roll) -> MAX (own pawn).
    let avg = 0;
    for (const r of ROLLS) avg += maxNode(next, me, r, ctx);
    return value + avg / ROLLS.length;
  }
  return value + opponentsReply(next, me, ctx);
}

/**
 * Pick the pawn the bot should move.
 * `legalPawnIds` are the pawns that may legally move with `roll` (already computed by the game).
 */
export function chooseBotPawn(
  world: World,
  me: Player,
  legalPawnIds: number[],
  roll: number,
  ctx: BotContext
): number {
  if (legalPawnIds.length <= 1) return legalPawnIds[0];
  let bestId = legalPawnIds[0];
  let bestScore = -Infinity;
  for (const id of legalPawnIds) {
    const score = scoreBotMove(world, me, id, roll, ctx);
    if (score > bestScore + 1e-9) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}
