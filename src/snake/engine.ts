import { BoardLayout, SnakeEvent, SnakeRng, SnakeRules } from './types';
import { DEFAULT_SNAKE_RULES } from './rules';
import { rowOfSquare } from './board';

/**
 * Snakes & Ladders rules engine. Pure: `applyRoll` never changes the state it is given and all
 * randomness comes from the injected `SnakeRng`, so every rule can be tested with scripted dice.
 */

export interface SnakePlayerState {
  /** 0 = not on the board yet, 1..100 = square. */
  position: number;
  /** Set by a Freeze square: this player's next turn is spent frozen (the token does not move). */
  skipNext: boolean;
  sixesInRow: number;
  /** The token is off the board and enters square 1 only on a roll of 1. */
  mustRollOne: boolean;
  /** Finishing place (1 = winner), null while still playing. */
  rank: number | null;
  /** Set by Exit Player: this seat has left the match and is skipped from then on. */
  left?: boolean;
}

export interface SnakeGameState {
  /** The board in play: a private copy, so moving snake heads never change the shared layouts. */
  board: BoardLayout;
  rules: SnakeRules;
  players: SnakePlayerState[];
  /** Seat that rolls next. */
  current: number;
  roundsCompleted: number;
  /** Seats in finishing order. */
  winners: number[];
  status: 'playing' | 'finished';
}

export function createGame(opts: {
  board: BoardLayout;
  playerCount: 2 | 3 | 4;
  rules?: SnakeRules;
  firstSeat?: number;
}): SnakeGameState {
  const rules = { ...(opts.rules ?? DEFAULT_SNAKE_RULES) };
  const board: BoardLayout = {
    ...opts.board,
    snakes: opts.board.snakes.map(s => ({ ...s })),
    ladders: opts.board.ladders.map(l => ({ ...l })),
    freeze: rules.freezeEnabled ? [...opts.board.freeze] : [],
    redJump: rules.redJumpEnabled ? [...opts.board.redJump] : [],
  };
  return {
    board,
    rules,
    players: Array.from({ length: opts.playerCount }, () => ({
      position: 0,
      skipNext: false,
      sixesInRow: 0,
      mustRollOne: rules.needOneToStart,
      rank: null,
    })),
    current: opts.firstSeat ?? 0,
    roundsCompleted: 0,
    winners: [],
    status: 'playing',
  };
}

/** Still in the match: has not finished and has not left. */
const isInPlay = (p: SnakePlayerState): boolean => p.rank === null && !p.left;

const cloneState = (s: SnakeGameState): SnakeGameState => ({
  ...s,
  board: {
    ...s.board,
    snakes: s.board.snakes.map(x => ({ ...x })),
    ladders: s.board.ladders.map(x => ({ ...x })),
    freeze: [...s.board.freeze],
    redJump: [...s.board.redJump],
  },
  rules: { ...s.rules },
  players: s.players.map(p => ({ ...p })),
  winners: [...s.winners],
});

/**
 * Moves every snake head to a random valid square in its OWN row (the tail never moves).
 * Not allowed: squares 1 and 100, any ladder end, any power square, any snake tail, any other
 * snake's head, or the head's current square. A head with no valid square stays where it is.
 */
export function moveSnakeHeads(
  board: BoardLayout,
  rng: SnakeRng
): { board: BoardLayout; moves: { tail: number; from: number; to: number }[] } {
  const snakes = board.snakes.map(s => ({ ...s }));
  const blocked = new Set<number>([1, 100]);
  for (const l of board.ladders) { blocked.add(l.base); blocked.add(l.top); }
  for (const p of board.freeze) blocked.add(p);
  for (const p of board.redJump) blocked.add(p);
  for (const s of snakes) blocked.add(s.tail);

  const moves: { tail: number; from: number; to: number }[] = [];
  snakes.forEach((snake, i) => {
    const otherHeads = new Set(snakes.filter((_, j) => j !== i).map(s => s.head));
    const first = rowOfSquare(snake.head) * 10 + 1;
    const candidates: number[] = [];
    for (let n = first; n < first + 10; n++) {
      if (!blocked.has(n) && !otherHeads.has(n) && n !== snake.head) candidates.push(n);
    }
    if (candidates.length === 0) return;
    const to = rng.pick(candidates);
    moves.push({ tail: snake.tail, from: snake.head, to });
    snake.head = to;
  });

  return { board: { ...board, snakes }, moves };
}

/** How many completed rounds until the heads move next, or null on boards with fixed snakes. */
export function roundsUntilHeadsMove(state: SnakeGameState): number | null {
  if (!state.board.movingSnakes) return null;
  const n = state.rules.headMoveEveryRounds;
  return n - (state.roundsCompleted % n);
}

/** Everyone rolls; the highest goes first; ties re-roll among the tied players only. */
export function pickFirstSeat(
  playerCount: number,
  rng: SnakeRng
): { seat: number; rounds: { seat: number; roll: number }[][] } {
  let contenders = Array.from({ length: playerCount }, (_, i) => i);
  const rounds: { seat: number; roll: number }[][] = [];
  for (let guard = 0; guard < 100; guard++) {
    const rolled = contenders.map(seat => ({ seat, roll: rng.d6() }));
    rounds.push(rolled);
    const best = Math.max(...rolled.map(r => r.roll));
    contenders = rolled.filter(r => r.roll === best).map(r => r.seat);
    if (contenders.length === 1) break;
  }
  return { seat: contenders[0], rounds };
}

/** A round is complete when the turn wraps from a higher seat back to a lower (or the same) one. */
function completeRound(state: SnakeGameState, events: SnakeEvent[], rng: SnakeRng): void {
  state.roundsCompleted += 1;
  if (state.board.movingSnakes && state.roundsCompleted % state.rules.headMoveEveryRounds === 0) {
    const result = moveSnakeHeads(state.board, rng);
    state.board = result.board;
    const moved = result.moves.filter(m => m.from !== m.to);
    if (moved.length > 0) events.push({ type: 'headsMoved', moves: moved });
    // A head that now sits on a token bites it: the token slides down to that snake's tail.
    state.players.forEach((p, seat) => {
      if (!isInPlay(p) || p.position < 1) return;
      const snake = state.board.snakes.find(s => s.head === p.position);
      if (!snake) return;
      events.push({ type: 'snake', seat, from: p.position, to: snake.tail });
      p.position = snake.tail;
    });
  }
}

/** Moves `current` to the next seat that is still in play (a frozen seat still gets its turn; see applyRoll). */
function advanceTurn(state: SnakeGameState, events: SnakeEvent[], rng: SnakeRng): void {
  const n = state.players.length;
  const origin = state.current;
  let seat = -1;
  for (let step = 1; step <= n; step++) {
    const candidate = (origin + step) % n;
    if (isInPlay(state.players[candidate])) { seat = candidate; break; }
  }
  if (seat === -1) return;
  if (seat <= origin) completeRound(state, events, rng);
  state.current = seat;
  events.push({ type: 'turn', from: origin, to: seat });
}

/** Final-landing resolution: ladder climbs, snake slides, powers fire. Only a Red Jump landing on a snake chains (the bite). */
function resolveLanding(state: SnakeGameState, square: number, seat: number, events: SnakeEvent[], rng: SnakeRng): number {
  const { board } = state;
  const ladder = board.ladders.find(l => l.base === square);
  if (ladder) {
    events.push({ type: 'ladder', seat, from: square, to: ladder.top });
    return ladder.top;
  }
  const snake = board.snakes.find(s => s.head === square);
  if (snake) {
    events.push({ type: 'snake', seat, from: square, to: snake.tail });
    return snake.tail;
  }
  if (board.freeze.includes(square)) {
    state.players[seat].skipNext = true;
    events.push({ type: 'freeze', seat });
    return square;
  }
  if (board.redJump.includes(square)) {
    const backward = rng.next() < 0.5;
    const k = rng.range(1, 5);
    const steps = backward ? -k : k;
    const dest = square + steps;
    if (dest > 100) {
      events.push({ type: 'blocked', seat, reason: 'jump-cancelled' });
      return square;
    }
    const to = Math.max(1, dest);
    events.push({ type: 'redJump', seat, from: square, to, steps });
    // A jump that lands on a snake head gets bitten like any other landing (no other power chains from here).
    const bitten = board.snakes.find(s => s.head === to);
    if (bitten) {
      events.push({ type: 'snake', seat, from: to, to: bitten.tail });
      return bitten.tail;
    }
    return to;
  }
  return square;
}

export function applyRoll(
  state: SnakeGameState,
  roll: number,
  rng: SnakeRng
): { state: SnakeGameState; events: SnakeEvent[] } {
  if (state.status !== 'playing') throw new Error('The game is over');
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`Invalid roll: ${roll}`);

  const next = cloneState(state);
  const events: SnakeEvent[] = [];
  const seat = next.current;
  const player = next.players[seat];
  const rules = next.rules;

  // 0. Frozen (same as Pass N Play): this turn is spent, the token stays put and thaws; it moves again on its next turn.
  if (player.skipNext) {
    player.skipNext = false;
    player.sixesInRow = 0;
    events.push({ type: 'skip', seat });
    advanceTurn(next, events, rng);
    return { state: next, events };
  }

  // 1. Third six in a row: no move, the turn passes.
  const sixes = roll === 6 ? player.sixesInRow + 1 : 0;
  if (sixes === 3) {
    player.sixesInRow = 0;
    events.push({ type: 'threeSixes', seat, result: rules.threeSixes });
    if (rules.threeSixes === 'backToStart') {
      player.position = 0;
      player.mustRollOne = true;
    }
    advanceTurn(next, events, rng);
    return { state: next, events };
  }
  player.sixesInRow = sixes;

  // 2. Move.
  let overshootBlocked = false;
  let waitingForOne = false;
  if (player.mustRollOne) {
    if (roll === 1) {
      player.mustRollOne = false;
      player.position = 1;
      events.push({ type: 'enter', seat });
    } else {
      waitingForOne = true;
      events.push({ type: 'blocked', seat, reason: 'need-one' });
    }
  } else {
    const from = player.position;
    let target = from + roll;
    if (target > 100) {
      if (rules.finish === 'exact') overshootBlocked = true;
      else target = 200 - target;
    }
    if (overshootBlocked) {
      events.push({ type: 'blocked', seat, reason: 'overshoot' });
    } else {
      events.push({ type: 'move', seat, from, to: target });
      player.position = resolveLanding(next, target, seat, events, rng);
    }
  }

  // 3. Win and end of game.
  if (player.position === 100) {
    player.rank = next.winners.length + 1;
    next.winners.push(seat);
    events.push({ type: 'win', seat, rank: player.rank });
    const stillPlaying = next.players.filter(isInPlay).length;
    if (rules.endPolicy === 'firstWinner' || stillPlaying <= 1) {
      if (rules.endPolicy === 'playToEnd') {
        next.players.forEach((p, i) => {
          if (isInPlay(p)) { p.rank = next.winners.length + 1; next.winners.push(i); }
        });
      }
      next.status = 'finished';
      events.push({ type: 'gameOver' });
      return { state: next, events };
    }
    advanceTurn(next, events, rng);
    return { state: next, events };
  }

  // 4. Extra turn on a 6, otherwise the turn passes.
  if (roll === 6 && rules.extraTurnOnSix && !player.skipNext && !waitingForOne && !(overshootBlocked && !rules.extraTurnOnOvershootSix)) {
    events.push({ type: 'extraTurn', seat });
    return { state: next, events };
  }
  player.sixesInRow = 0;
  advanceTurn(next, events, rng);
  return { state: next, events };
}

/**
 * Exit Player: the seat leaves the match and its token disappears. If it was their turn the turn passes on.
 * When only one player is still in play they win by default and the game ends. A seat that already finished
 * cannot be removed (the state comes back unchanged).
 */
export function removePlayer(
  state: SnakeGameState,
  seat: number,
  rng: SnakeRng
): { state: SnakeGameState; events: SnakeEvent[] } {
  const player = state.players[seat];
  if (state.status !== 'playing' || !player || !isInPlay(player)) return { state, events: [] };

  const next = cloneState(state);
  const events: SnakeEvent[] = [{ type: 'left', seat }];
  next.players[seat].left = true;

  const inPlay = next.players.map((p, i) => ({ p, i })).filter(x => isInPlay(x.p));
  if (inPlay.length <= 1) {
    if (inPlay.length === 1) {
      const last = inPlay[0];
      last.p.rank = next.winners.length + 1;
      next.winners.push(last.i);
      events.push({ type: 'win', seat: last.i, rank: last.p.rank });
    }
    next.status = 'finished';
    events.push({ type: 'gameOver' });
    return { state: next, events };
  }

  if (next.current === seat) advanceTurn(next, events, rng);
  return { state: next, events };
}
