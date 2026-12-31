import { GameMode, GameRules, Player } from '../types/ludo';
import { getUnlockRolls } from './gameRulesEngine';

/**
 * Dice balancing shared by every Ludo mode (Classic, Team Up, Quick, VS Computer) and Snakes & Ladders.
 * In priority order:
 *
 *  1. Third six in a row: never forced, and in Ludo (`blockThirdSix`) it cannot come at all.
 *  2. Finish: once the winning token can reach home with one roll, the exact number it needs stays away
 *     for the first 2 rolls and then comes for certain on the 3rd, 4th or 5th one (picked at random).
 *  3. Opening: a player with every token waiting gets the opening number by their 2nd or 3rd roll.
 *  4. Six: one comes for certain by the 5th or 6th roll in Ludo, by the 3rd or 4th in Snakes & Ladders.
 *
 * Everything else is a plain fair die, including the roll right after a six (a double six is 1/6).
 */
export const SIX_TARGET = [5, 6] as const;
export const SNAKE_SIX_TARGET = [3, 4] as const;
export const OPENING_TARGET = [2, 3] as const;
export const FINISH_TARGET = [3, 5] as const;

export interface DiceRng {
  next(): number;
  range(min: number, max: number): number;
}

/** A guarantee in progress: `rolls` made so far, and the roll number on which the number is certain. */
interface Countdown {
  rolls: number;
  target: number;
}

/** Counters of one match. Six streaks belong to the seat that rolls; the others to the tokens' owner. */
export interface DiceMemory {
  six: Record<string, Countdown>;
  opening: Record<string, Countdown>;
  finish: Record<string, Countdown>;
}

export const createDiceMemory = (): DiceMemory => ({ six: {}, opening: {}, finish: {} });

export interface RollContext {
  /** Seat that throws the dice. */
  seatId: string;
  /** Owner of the tokens being moved (differs from the seat when helping a Team Up partner). */
  ownerId?: string;
  /** Sixes this seat has already rolled in a row in this turn. */
  sixesInRow: number;
  /** Ludo: a third six in a row can never come. */
  blockThirdSix: boolean;
  /** The six guarantee: the roll on which a six is certain is picked from this range. */
  sixTarget: readonly [number, number];
  /** The number that opens a token when every token is still waiting, otherwise null. */
  openingRoll: number | null;
  /** The number that wins the game with this roll, otherwise null. */
  finishRoll: number | null;
  /** True when a six would be wasted (only the finishing token is left), so none is forced. */
  pauseSix: boolean;
}

/** Counts this roll and returns the countdown, starting a new one if needed. */
function tick(store: Record<string, Countdown>, id: string, [min, max]: readonly [number, number], rng: DiceRng): Countdown {
  const countdown = store[id] ?? { rolls: 0, target: rng.range(min, max) };
  countdown.rolls += 1;
  store[id] = countdown;
  return countdown;
}

const isDue = (c: Countdown | null): boolean => c !== null && c.rolls >= c.target;

/** Rolls the die for this seat and updates `memory`. */
export function rollBalancedDie(memory: DiceMemory, ctx: RollContext, rng: DiceRng): number {
  const owner = ctx.ownerId ?? ctx.seatId;
  const { openingRoll, finishRoll } = ctx;
  const thirdSix = ctx.sixesInRow >= 2;
  const canForce = (face: number): boolean => !(face === 6 && thirdSix);

  const six = tick(memory.six, ctx.seatId, ctx.sixTarget, rng);

  let opening: Countdown | null = null;
  if (openingRoll !== null) opening = tick(memory.opening, owner, OPENING_TARGET, rng);
  else delete memory.opening[owner];

  let finish: Countdown | null = null;
  if (finishRoll !== null) finish = tick(memory.finish, owner, FINISH_TARGET, rng);
  else delete memory.finish[owner];

  let roll: number;
  if (finishRoll !== null && isDue(finish) && canForce(finishRoll)) {
    roll = finishRoll;
  } else if (openingRoll !== null && isDue(opening) && canForce(openingRoll)) {
    roll = openingRoll;
  } else if (!ctx.pauseSix && finishRoll !== 6 && isDue(six) && canForce(6)) {
    roll = 6;
  } else {
    const faces = [1, 2, 3, 4, 5, 6].filter(
      face => face !== finishRoll && !(face === 6 && thirdSix && ctx.blockThirdSix)
    );
    roll = faces[Math.floor(rng.next() * faces.length)];
  }

  if (roll === 6) delete memory.six[ctx.seatId];
  return roll;
}

// ---------------------------------------------------------------------------
// Ludo: reading the roll context from the board
// ---------------------------------------------------------------------------

const unfinishedPawns = (player: Player) => player.pawns.filter(p => !p.isHome && p.step < 56);

/** True when every unfinished token of the player is still waiting in the yard. */
export function isLockedOut(player: Player): boolean {
  const unfinished = unfinishedPawns(player);
  return unfinished.length > 0 && unfinished.every(p => p.step === -1);
}

/** The opening roll: a 6 when it opens a token, otherwise the first opening roll of the active unlock rule. */
export function getOpeningRoll(rules: Pick<GameRules, 'openOnSixOnly' | 'pawnUnlock'>): number {
  const unlock = getUnlockRolls(rules);
  return unlock.includes(6) ? 6 : unlock[0];
}

/**
 * The exact roll that brings the player's winning token home, or null when one roll cannot do it: from the finish
 * row (steps 51-55), or with a 6 from step 50, the box before it, unless the home is still locked.
 * Quick Mode is won with one token, so the most advanced one counts; other modes need the last token.
 */
export function getFinishRowExactRoll(player: Player, mode?: GameMode, mustCapture = false): number | null {
  const unfinished = unfinishedPawns(player);
  if (mode !== 'QUICK_MODE' && unfinished.length !== 1) return null;
  const homeOpen = !mustCapture || player.hasCaptured;
  const steps = unfinished
    .filter(p => (p.inHomeCorridor === true && p.step >= 51 && p.step <= 55) || (homeOpen && p.step === 50))
    .map(p => p.step);
  return steps.length > 0 ? 56 - Math.max(...steps) : null;
}

/** One Ludo roll: `seat` throws, `owner` is the player whose tokens will move. */
export function rollLudoDie(
  memory: DiceMemory,
  seat: Player,
  owner: Player,
  rules: Pick<GameRules, 'openOnSixOnly' | 'pawnUnlock'> & Partial<Pick<GameRules, 'mustCaptureToEnterHome'>>,
  mode: GameMode,
  rng: DiceRng
): number {
  const finishRoll = getFinishRowExactRoll(owner, mode, rules.mustCaptureToEnterHome);
  return rollBalancedDie(memory, {
    seatId: seat.id,
    ownerId: owner.id,
    sixesInRow: seat.consecutiveSixes,
    blockThirdSix: true,
    sixTarget: SIX_TARGET,
    openingRoll: isLockedOut(owner) ? getOpeningRoll(rules) : null,
    finishRoll,
    pauseSix: finishRoll !== null && unfinishedPawns(owner).length === 1,
  }, rng);
}

// ---------------------------------------------------------------------------
// Snakes & Ladders
// ---------------------------------------------------------------------------

/** One Snakes & Ladders roll. A frozen turn moves nothing, so it is a plain roll that is not counted. */
export function rollSnakeDie(
  memory: DiceMemory,
  seat: number,
  player: { position: number; skipNext: boolean; sixesInRow: number; mustRollOne: boolean },
  rng: DiceRng
): number {
  if (player.skipNext) return rng.range(1, 6);
  const finishRoll = !player.mustRollOne && player.position >= 94 && player.position < 100 ? 100 - player.position : null;
  return rollBalancedDie(memory, {
    seatId: `seat-${seat}`,
    sixesInRow: player.sixesInRow,
    blockThirdSix: false,
    sixTarget: SNAKE_SIX_TARGET,
    openingRoll: player.mustRollOne ? 1 : null,
    finishRoll,
    pauseSix: finishRoll !== null,
  }, rng);
}
