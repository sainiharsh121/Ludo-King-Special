let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) { console.error(`❌ FAIL: ${name}`); process.exit(1); }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

import { createGame, applyRoll, moveSnakeHeads, roundsUntilHeadsMove, pickFirstSeat, SnakeGameState } from '../src/snake/engine';
import { createPRNG } from '../src/engine/rng';
import { validateBoard, rowOfSquare } from '../src/snake/board';
import { BoardLayout, SnakeRng, SnakeRules, SnakeEvent } from '../src/snake/types';
import { DEFAULT_SNAKE_RULES } from '../src/snake/rules';
import { getBoard } from '../src/snake/boards';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The user's example board: ladders 4->25, 28->84; snakes 62->19, 97->78. */
const board = (p: Partial<BoardLayout> = {}): BoardLayout => ({
  id: 'classic', name: 'Test', blurb: 'test',
  snakes: [{ head: 62, tail: 19 }, { head: 97, tail: 78 }],
  ladders: [{ base: 4, top: 25 }, { base: 28, top: 84 }],
  freeze: [], redJump: [], movingSnakes: false, ...p,
});

/** A random source that must not be used (core moves are deterministic). */
const noRng: SnakeRng = {
  next: () => { throw new Error('rng.next used'); },
  range: () => { throw new Error('rng.range used'); },
  pick: () => { throw new Error('rng.pick used'); },
  d6: () => { throw new Error('rng.d6 used'); },
};

function game(positions: number[], opts: { board?: BoardLayout; rules?: Partial<SnakeRules>; current?: number } = {}): SnakeGameState {
  const g = createGame({
    board: opts.board ?? board(),
    playerCount: positions.length as 2 | 3 | 4,
    // The shipped default is NO extra turn on a 6; most older checks exercise the optional extra-turn rule.
    rules: { ...DEFAULT_SNAKE_RULES, extraTurnOnSix: true, extraTurnOnOvershootSix: true, ...opts.rules },
  });
  positions.forEach((p, i) => { g.players[i].position = p; g.players[i].mustRollOne = p === 0 && g.rules.needOneToStart; });
  if (opts.current !== undefined) g.current = opts.current;
  return g;
}

const has = (events: SnakeEvent[], type: string) => events.some(e => e.type === type);
const find = <T extends SnakeEvent['type']>(events: SnakeEvent[], type: T) =>
  events.find(e => e.type === type) as Extract<SnakeEvent, { type: T }> | undefined;

console.log('--- TEST SUITE: snake engine core ---');

// ---- new game ----
{
  const g = createGame({ board: board(), playerCount: 3 });
  check('a new game starts with everyone off the board, seat 0 to roll, status playing',
    g.players.length === 3 && g.players.every(p => p.position === 0 && p.rank === null && !p.skipNext && p.mustRollOne) && g.current === 0 && g.status === 'playing' && g.winners.length === 0 && g.roundsCompleted === 0);
  check('firstSeat chooses who rolls first', createGame({ board: board(), playerCount: 4, firstSeat: 2 }).current === 2);
}
{
  const withPowers = (rules: Partial<SnakeRules>) =>
    createGame({ board: getBoard('moving'), playerCount: 2, rules: { ...DEFAULT_SNAKE_RULES, ...rules } }).board;
  check('power squares are kept when the powers are on', withPowers({}).freeze.length === 3 && withPowers({}).redJump.length === 2);
  check('Freeze squares are removed when Freeze is off', withPowers({ freezeEnabled: false }).freeze.length === 0 && withPowers({ freezeEnabled: false }).redJump.length === 2);
  check('Red Jump squares are removed when Red Jump is off', withPowers({ redJumpEnabled: false }).redJump.length === 0 && withPowers({ redJumpEnabled: false }).freeze.length === 3);
}

// ---- the user's edge-case table ----
{
  const r = applyRoll(game([24, 0]), 4, noRng);
  const l = find(r.events, 'ladder');
  check('24 + 4 -> 28 -> ladder -> 84', r.state.players[0].position === 84 && l?.from === 28 && l?.to === 84);
}
{
  const r = applyRoll(game([80, 0]), 4, noRng);
  check('80 + 4 lands on a ladder top (84): nothing happens', r.state.players[0].position === 84 && !has(r.events, 'ladder') && !has(r.events, 'snake'));
}
{
  const r = applyRoll(game([93, 0]), 4, noRng);
  const s = find(r.events, 'snake');
  check('93 + 4 -> 97 = snake head -> 78', r.state.players[0].position === 78 && s?.from === 97 && s?.to === 78);
}
{
  const r = applyRoll(game([98, 0]), 5, noRng);
  const b = find(r.events, 'blocked');
  check('98 + 5 in exact mode: the token stays on 98 and the turn passes', r.state.players[0].position === 98 && b?.reason === 'overshoot' && r.state.current === 1);
}
{
  const r = applyRoll(game([98, 0], { rules: { finish: 'bounce' } }), 5, noRng);
  check('98 + 5 in bounce mode: bounces to 97 = snake head -> 78', r.state.players[0].position === 78 && find(r.events, 'snake')?.from === 97);
}
{
  const r = applyRoll(game([99, 0], { rules: { finish: 'bounce' } }), 6, noRng);
  check('99 + 6 in bounce mode lands on 95', r.state.players[0].position === 95);
}
{
  const r = applyRoll(game([94, 0]), 6, noRng);
  const w = find(r.events, 'win');
  check('94 + 6 -> 100 wins: rank 1, game finished, no extra roll even on a 6',
    r.state.players[0].position === 100 && w?.rank === 1 && r.state.players[0].rank === 1 && same(r.state.winners, [0]) && r.state.status === 'finished' && !has(r.events, 'turn'));
}
{
  const r = applyRoll(game([86, 0], { board: board({ ladders: [{ base: 90, top: 100 }], snakes: [] }) }), 4, noRng);
  check('a ladder that ends on 100 also wins', r.state.players[0].position === 100 && find(r.events, 'win')?.rank === 1);
}
{
  const r = applyRoll(game([10, 10]), 3, noRng);
  check('two tokens may share a square and nothing is captured', r.state.players[0].position === 13 && r.state.players[1].position === 10);
  const same2 = applyRoll(game([10, 7], { current: 1 }), 3, noRng);
  check('moving onto another token on the same square causes no event', same2.state.players[1].position === 10 && same2.state.players[0].position === 10 && same2.events.every(e => ['move', 'turn'].includes(e.type)));
}
{
  const r = applyRoll(game([0, 0], { rules: { needOneToStart: false } }), 3, noRng);
  check('a normal move: the token walks, the turn passes to the next seat', r.state.players[0].position === 3 && r.state.current === 1 && has(r.events, 'move') && find(r.events, 'turn')?.to === 1);
}

// ---- purity and input checks ----
{
  const g = game([24, 0]);
  const before = JSON.stringify(g);
  applyRoll(g, 4, noRng);
  check('applyRoll does not change the state it was given', JSON.stringify(g) === before);
}
{
  const g = game([24, 0]);
  const throws = (roll: number) => { try { applyRoll(g, roll, noRng); return false; } catch { return true; } };
  check('rolls 0, 7 and 2.5 are rejected', throws(0) && throws(7) && throws(2.5));
  const done = applyRoll(game([94, 0]), 6, noRng).state;
  check('rolling in a finished game is rejected', (() => { try { applyRoll(done, 3, noRng); return false; } catch { return true; } })());
}

// =====================================================================
// Task 5: sixes, powers, end policies, rounds, moving heads, first seat
// =====================================================================

/** Dice/random source that returns scripted values in order and throws when a list runs dry. */
function scripted(s: { next?: number[]; range?: number[]; pick?: number[]; d6?: number[] } = {}): SnakeRng {
  const take = (arr: number[] | undefined, what: string): number => {
    if (!arr || arr.length === 0) throw new Error(`scripted ${what} ran dry`);
    return arr.shift()!;
  };
  return {
    next: () => take(s.next, 'next'),
    range: () => take(s.range, 'range'),
    pick: <T>(a: T[]) => a[take(s.pick, 'pick')],
    d6: () => take(s.d6, 'd6'),
  };
}

// ---- sixes ----
{
  const r = applyRoll(game([10, 0]), 6, noRng);
  check('a 6 moves the token and earns an extra roll (the same seat rolls again)', r.state.players[0].position === 16 && r.state.current === 0 && has(r.events, 'extraTurn') && !has(r.events, 'turn') && r.state.players[0].sixesInRow === 1);
  const after = applyRoll(r.state, 4, noRng);
  check('a non-6 ends the streak and passes the turn', after.state.players[0].sixesInRow === 0 && after.state.current === 1);
  const off = applyRoll(game([10, 0], { rules: { extraTurnOnSix: false } }), 6, noRng);
  check('with the extra-turn rule off a 6 passes the turn', off.state.current === 1 && !has(off.events, 'extraTurn') && off.state.players[0].sixesInRow === 0);
}
{
  const g = game([10, 0]); g.players[0].sixesInRow = 2;
  const r = applyRoll(g, 6, noRng);
  check('third six (void): no move, the turn passes, the six counter resets', r.state.players[0].position === 10 && find(r.events, 'threeSixes')?.result === 'void' && r.state.current === 1 && r.state.players[0].sixesInRow === 0);
  const g2 = game([10, 0], { rules: { threeSixes: 'backToStart' } }); g2.players[0].sixesInRow = 2;
  const r2 = applyRoll(g2, 6, noRng);
  check('third six (back to start): the token returns to the start and needs a 1', r2.state.players[0].position === 0 && r2.state.players[0].mustRollOne === true && r2.state.current === 1 && find(r2.events, 'threeSixes')?.result === 'backToStart');
}
{
  const g = game([0, 0]);
  check('by default every token starts off the board and needs a 1', DEFAULT_SNAKE_RULES.needOneToStart === true && g.players.every(p => p.mustRollOne));
  for (const roll of [2, 3, 4, 5, 6]) {
    const a = applyRoll(g, roll, noRng);
    check(`off the board, a ${roll} does not move the token and the turn passes`, a.state.players[0].position === 0 && find(a.events, 'blocked')?.reason === 'need-one' && a.state.current === 1 && a.state.players[0].mustRollOne && !has(a.events, 'extraTurn'));
  }
  const b = applyRoll(g, 1, noRng);
  check('rolling a 1 enters the token on square 1 and the turn passes', b.state.players[0].position === 1 && has(b.events, 'enter') && !has(b.events, 'move') && b.state.current === 1 && !b.state.players[0].mustRollOne);
  const c = applyRoll(b.state, 3, noRng);
  const c2 = applyRoll(c.state, 4, noRng);
  check('once on the board the token moves with any roll', c2.state.players[0].position === 5);
}
{
  const g = createGame({ board: board(), playerCount: 2, rules: { ...DEFAULT_SNAKE_RULES, needOneToStart: false } });
  check('with the start rule off, tokens do not need a 1', g.players.every(p => !p.mustRollOne));
  const a = applyRoll(g, 4, noRng);
  check('with the start rule off, the first roll moves the token', a.state.players[0].position === 25 || a.state.players[0].position === 4);
}
{
  const o = applyRoll(game([96, 0]), 6, noRng);
  check('an overshoot 6 still earns the extra roll by default', o.state.players[0].position === 96 && find(o.events, 'blocked')?.reason === 'overshoot' && o.state.current === 0 && has(o.events, 'extraTurn'));
  const o2 = applyRoll(game([96, 0], { rules: { extraTurnOnOvershootSix: false } }), 6, noRng);
  check('an overshoot 6 passes the turn when that toggle is off', o2.state.current === 1 && !has(o2.events, 'extraTurn'));
}

// ---- Freeze (same idea as Pass N Play: the frozen token loses its next turn, then moves again) ----
{
  const fb = board({ freeze: [7] });
  const r = applyRoll(game([3, 5], { board: fb }), 4, noRng);
  check('landing on Freeze: the player is frozen and the turn passes', r.state.players[0].position === 7 && has(r.events, 'freeze') && r.state.players[0].skipNext === true && r.state.current === 1);
  const r2 = applyRoll(r.state, 3, noRng);
  check('the other player moves normally while the token is frozen', r2.state.players[1].position === 8 && r2.state.current === 0 && r2.state.players[0].skipNext === true);
  const r3 = applyRoll(r2.state, 5, noRng);
  check('the frozen player\'s next turn is spent: the token does not move, the ice thaws, the turn passes', has(r3.events, 'skip') && r3.state.players[0].position === 7 && r3.state.players[0].skipNext === false && r3.state.current === 1);
  const r4 = applyRoll(r3.state, 1, noRng);
  const r5 = applyRoll(r4.state, 3, noRng);
  check('the turn after that the token moves again', r5.state.players[0].position === 10 && !has(r5.events, 'skip'));

  const six = applyRoll(game([1, 0], { board: fb }), 6, noRng);
  check('Freeze reached with a 6: no extra roll even when the extra-turn rule is on', six.state.players[0].position === 7 && six.state.current === 1 && six.state.players[0].skipNext === true && !has(six.events, 'extraTurn'));

  const frozenSix = game([7, 0]); frozenSix.players[0].skipNext = true;
  const fs = applyRoll(frozenSix, 6, noRng);
  check('a 6 rolled while frozen does not move the token and gives no extra roll', fs.state.players[0].position === 7 && fs.state.current === 1 && !has(fs.events, 'extraTurn'));

  const off = applyRoll(game([3, 0], { board: fb, rules: { freezeEnabled: false } }), 4, noRng);
  check('with Freeze switched off the square does nothing', off.state.players[0].position === 7 && !has(off.events, 'freeze') && off.state.players[0].skipNext === false);
}
{
  const pit = getBoard('pit');
  const sq = pit.freeze[0];
  const g = createGame({ board: pit, playerCount: 2 });
  g.players[0].position = sq - 2; g.players[0].mustRollOne = false;
  const r = applyRoll(g, 2, { ...noRng, next: () => 0.9, range: () => 1, pick: <T,>(a: T[]) => a[0] });
  check('board 3 (Snake Pit) freeze squares freeze the token the same way', has(r.events, 'freeze') && r.state.players[0].skipNext === true && r.state.current === 1);
}
{
  const g = game([10, 10]); g.players[0].skipNext = true; g.players[1].skipNext = true;
  const r = applyRoll(g, 1, noRng);
  check('a frozen player rolling just loses the turn and play moves on', r.state.current === 1 && !r.state.players[0].skipNext && r.state.players[1].skipNext && r.state.players[0].position === 10);
}
{
  check('by default a 6 gives no extra turn', DEFAULT_SNAKE_RULES.extraTurnOnSix === false && DEFAULT_SNAKE_RULES.extraTurnOnOvershootSix === false);
  const d = createGame({ board: board(), playerCount: 2 });
  d.players[0].position = 10; d.players[0].mustRollOne = false;
  const r = applyRoll(d, 6, noRng);
  check('with the default rules a 6 moves and the turn passes to the next player', r.state.players[0].position === 16 && r.state.current === 1 && !has(r.events, 'extraTurn'));
}

// ---- Red Jump ----
{
  const rb = board({ redJump: [7], snakes: [], ladders: [] });
  const fwd = applyRoll(game([3, 0], { board: rb }), 4, scripted({ next: [0.9], range: [3] }));
  const f = find(fwd.events, 'redJump');
  check('Red Jump forward: +3 from 7 lands on 10', fwd.state.players[0].position === 10 && f?.from === 7 && f?.to === 10 && f?.steps === 3 && fwd.state.current === 1);
  const back = applyRoll(game([3, 0], { board: rb }), 4, scripted({ next: [0.1], range: [5] }));
  const b = find(back.events, 'redJump');
  check('Red Jump backward: -5 from 7 lands on 2', back.state.players[0].position === 2 && b?.to === 2 && b?.steps === -5);
  const floor = applyRoll(game([2, 0], { board: board({ redJump: [3], snakes: [], ladders: [] }) }), 1, scripted({ next: [0.1], range: [5] }));
  check('Red Jump backward never goes below square 1', floor.state.players[0].position === 1);
  const cb = board({ redJump: [98], snakes: [], ladders: [] });
  const cancel = applyRoll(game([94, 0], { board: cb }), 4, scripted({ next: [0.9], range: [5] }));
  check('Red Jump forward past 100 is cancelled', cancel.state.players[0].position === 98 && find(cancel.events, 'blocked')?.reason === 'jump-cancelled' && cancel.state.status === 'playing');
  const win = applyRoll(game([94, 0], { board: cb }), 4, scripted({ next: [0.9], range: [2] }));
  check('Red Jump forward to exactly 100 wins', win.state.players[0].position === 100 && find(win.events, 'win')?.rank === 1);
  const chain = applyRoll(game([3, 0], { board: board({ redJump: [7], snakes: [], ladders: [{ base: 10, top: 40 }] }) }), 4, scripted({ next: [0.9], range: [3] }));
  check('the Red Jump result square triggers nothing (no chain into a ladder)', chain.state.players[0].position === 10 && !has(chain.events, 'ladder'));
  // A jump that lands on a snake head: the snake bites (forward and backward), and the bite ends the move.
  const snakeBoard = board({ redJump: [7], snakes: [{ head: 10, tail: 2 }], ladders: [] });
  const bitFwd = applyRoll(game([3, 0], { board: snakeBoard }), 4, scripted({ next: [0.9], range: [3] }));
  const bite = find(bitFwd.events, 'snake');
  check('a Red Jump that lands on a snake head gets bitten (forward jump)', bitFwd.state.players[0].position === 2 && bite?.from === 10 && bite?.to === 2 && has(bitFwd.events, 'redJump'));
  const snakeBack = board({ redJump: [7], snakes: [{ head: 4, tail: 1 }], ladders: [] });
  const bitBack = applyRoll(game([3, 0], { board: snakeBack }), 4, scripted({ next: [0.1], range: [3] }));
  check('a Red Jump that lands on a snake head gets bitten (backward jump)', bitBack.state.players[0].position === 1 && find(bitBack.events, 'snake')?.from === 4);
  check('the redJump event comes before the snake event', bitFwd.events.findIndex(e => e.type === 'redJump') < bitFwd.events.findIndex(e => e.type === 'snake'));
  const off = applyRoll(game([3, 0], { board: rb, rules: { redJumpEnabled: false } }), 4, noRng);
  check('with Red Jump switched off the square does nothing', off.state.players[0].position === 7 && !has(off.events, 'redJump'));
}

// ---- end policies ----
{
  const first = applyRoll(game([94, 50, 60]), 6, noRng);
  check('3 players, first winner ends the game', first.state.status === 'finished' && same(first.state.winners, [0]) && has(first.events, 'gameOver'));
  const r1 = applyRoll(game([94, 50, 60], { rules: { endPolicy: 'playToEnd' } }), 6, noRng);
  check('playToEnd: after the first win the game goes on and the winner leaves the rotation', r1.state.status === 'playing' && same(r1.state.winners, [0]) && r1.state.current === 1 && !has(r1.events, 'gameOver') && !has(r1.events, 'extraTurn'));
  r1.state.players[1].position = 94;
  const r2 = applyRoll(r1.state, 6, noRng);
  check('playToEnd: the game ends when one player is left, who takes the last place', r2.state.status === 'finished' && same(r2.state.winners, [0, 1, 2]) && r2.state.players[2].rank === 3 && has(r2.events, 'gameOver'));
  const two = applyRoll(game([94, 10], { rules: { endPolicy: 'playToEnd' } }), 6, noRng);
  check('2 players: playToEnd also ends at the first win', two.state.status === 'finished' && same(two.state.winners, [0, 1]) && two.state.players[1].rank === 2);
}

// ---- rounds and moving heads ----
{
  const g = game([10, 10, 10, 10], { rules: { endPolicy: 'playToEnd' } });
  g.players[1].rank = 1; g.winners = [1];
  let s = g; const seats: number[] = [];
  for (let i = 0; i < 3; i++) { seats.push(s.current); s = applyRoll(s, 1, noRng).state; }
  check('finished players are skipped; a round completes when the turn wraps to a lower seat', same(seats, [0, 2, 3]) && s.current === 0 && s.roundsCompleted === 1);
}
{
  const headBoard = (movingSnakes = true) => board({ snakes: [{ head: 62, tail: 19 }], ladders: [], movingSnakes });
  check('roundsUntilHeadsMove is null on boards with fixed snakes', roundsUntilHeadsMove(game([0, 0], { board: headBoard(false) })) === null);
  check('roundsUntilHeadsMove is 10 at the start with the default (after 10 moves of each player)', roundsUntilHeadsMove(game([0, 0], { board: headBoard() })) === 10);
  check('roundsUntilHeadsMove is 3 at the start when set to every 3 rounds', roundsUntilHeadsMove(game([0, 0], { board: headBoard(), rules: { headMoveEveryRounds: 3 } })) === 3);

  const shared = headBoard();
  let r = applyRoll(createGame({ board: shared, playerCount: 2, rules: { headMoveEveryRounds: 1 } }), 1, scripted({ pick: [0] }));
  check('no head move in the middle of a round', !has(r.events, 'headsMoved') && r.state.roundsCompleted === 0);
  r = applyRoll(r.state, 1, scripted({ pick: [0] }));
  const hm = find(r.events, 'headsMoved');
  check('after a full round the snake head moves within its own row, the tail stays', r.state.roundsCompleted === 1 && hm?.moves[0].from === 62 && hm?.moves[0].to === 61 && r.state.board.snakes[0].head === 61 && r.state.board.snakes[0].tail === 19);
  check('the shared board layout is not modified by a game', shared.snakes[0].head === 62);

  // A head that moves onto a token bites it.
  const biteRules = { headMoveEveryRounds: 1, extraTurnOnSix: false, needOneToStart: false };
  let bg = game([60, 10, 30], { board: headBoard(), rules: biteRules });
  bg = applyRoll(bg, 1, scripted({ pick: [0] })).state;   // seat 0: 60 -> 61
  bg = applyRoll(bg, 1, scripted({ pick: [0] })).state;   // seat 1: 10 -> 11
  const last = applyRoll(bg, 1, scripted({ pick: [0] })); // seat 2: 30 -> 31, round ends, head 62 -> 61
  const bites = last.events.filter(e => e.type === 'snake');
  check('a snake head that moves onto a token bites it: the token slides to the tail', last.state.players[0].position === 19 && bites.length === 1 && bites[0].type === 'snake' && bites[0].seat === 0 && bites[0].from === 61 && bites[0].to === 19);
  check('the other tokens are not touched by the moving head', last.state.players[1].position === 11 && last.state.players[2].position === 31);
  const order = last.events.map(e => e.type);
  check('headsMoved is announced before the bite, and the bite before the next turn', order.indexOf('headsMoved') < order.indexOf('snake') && order.indexOf('snake') < order.indexOf('turn'));
  // Two tokens on the same square are both bitten; tokens off the board and finished/left seats are ignored.
  let two = game([61, 61, 0], { board: headBoard(), rules: { ...biteRules, needOneToStart: true }, current: 2 });
  two.players[2].mustRollOne = true;
  const wrap = applyRoll(two, 2, scripted({ pick: [0] })); // seat 2 needs a 1: blocked; turn wraps to seat 0 -> round complete
  check('every token on the new head square is bitten', wrap.state.players[0].position === 19 && wrap.state.players[1].position === 19 && wrap.events.filter(e => e.type === 'snake').length === 2);
  check('a token that has not entered the board (square 0) is never bitten', wrap.state.players[2].position === 0);
  const quiet = applyRoll(game([50, 10], { board: headBoard(), rules: biteRules }), 1, scripted({ pick: [0] }));
  const quiet2 = applyRoll(quiet.state, 1, scripted({ pick: [0] }));
  check('a head that moves onto an empty square bites nobody', !has(quiet2.events, 'snake') && quiet2.state.players[0].position === 51);

  let st = game([0, 0], { board: headBoard(), rules: { headMoveEveryRounds: 3 } });
  const moved: number[] = [];
  for (let i = 1; i <= 6; i++) {
    const rr = applyRoll(st, 1, scripted({ pick: [0] }));
    st = rr.state;
    if (has(rr.events, 'headsMoved')) moved.push(i);
    if (i === 2) check('roundsUntilHeadsMove counts down (2 left after one round of 3)', roundsUntilHeadsMove(st) === 2);
  }
  check('with every 3 rounds the heads move only after the third round', same(moved, [6]));

  let fixed = game([0, 0], { board: headBoard(false) });
  for (let i = 0; i < 4; i++) fixed = applyRoll(fixed, 1, noRng).state;
  check('fixed snakes never move (the random source is not even used)', fixed.board.snakes[0].head === 62 && fixed.roundsCompleted === 2);
}
for (const id of ['moving', 'pit'] as const) {
  const original = getBoard(id);
  const snapshot = JSON.stringify(original);
  const forbidden = new Set<number>([1, 100, ...original.ladders.flatMap(l => [l.base, l.top]), ...original.freeze, ...original.redJump, ...original.snakes.map(s => s.tail)]);
  let ok = true;
  const changed = original.snakes.map(() => false);
  for (let seed = 1; seed <= 200; seed++) {
    const res = moveSnakeHeads(original, createPRNG(seed));
    res.board.snakes.forEach((s, i) => {
      const o = original.snakes[i];
      if (rowOfSquare(s.head) !== rowOfSquare(o.head) || s.tail !== o.tail || forbidden.has(s.head)) ok = false;
      if (s.head !== o.head) changed[i] = true;
    });
    if (new Set(res.board.snakes.map(s => s.head)).size !== res.board.snakes.length) ok = false;
    if (validateBoard(res.board).length !== 0) ok = false;
  }
  check(`${id}: heads stay in their row, avoid special squares and the board stays valid (200 seeds)`, ok);
  check(`${id}: every snake head has somewhere else to go`, changed.every(Boolean));
  check(`${id}: moveSnakeHeads does not change the board it is given`, JSON.stringify(original) === snapshot);
}

// ---- first player ----
{
  const r = pickFirstSeat(3, scripted({ d6: [3, 6, 2] }));
  check('pickFirstSeat: the highest roll goes first', r.seat === 1 && r.rounds.length === 1 && same(r.rounds[0], [{ seat: 0, roll: 3 }, { seat: 1, roll: 6 }, { seat: 2, roll: 2 }]));
  const t = pickFirstSeat(3, scripted({ d6: [5, 5, 2, 1, 4] }));
  check('pickFirstSeat: a tie re-rolls only the tied players', t.seat === 1 && t.rounds.length === 2 && same(t.rounds[1], [{ seat: 0, roll: 1 }, { seat: 1, roll: 4 }]));
  const rng = createPRNG(7);
  let ok = true;
  for (let i = 0; i < 200; i++) { const x = pickFirstSeat(4, rng); if (x.seat < 0 || x.seat > 3) ok = false; }
  check('pickFirstSeat always returns a valid seat (200 random runs)', ok);
}

console.log(`\n🎉 All ${passed} snake_engine checks passed!`);
