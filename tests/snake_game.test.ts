let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) { console.error(`❌ FAIL: ${name}`); process.exit(1); }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

import { createGame, applyRoll, removePlayer, SnakeGameState } from '../src/snake/engine';
import { BoardLayout, SnakeRng, SnakeRules, SnakeEvent } from '../src/snake/types';
import { DEFAULT_SNAKE_RULES } from '../src/snake/rules';
import { buildPlayback, squarePath } from '../src/snake/playback';

const board = (): BoardLayout => ({
  id: 'classic', name: 'Test', blurb: 'test',
  snakes: [{ head: 62, tail: 19 }], ladders: [{ base: 4, top: 25 }],
  freeze: [], redJump: [], movingSnakes: false,
});

const noRng: SnakeRng = {
  next: () => { throw new Error('rng.next used'); },
  range: () => { throw new Error('rng.range used'); },
  pick: () => { throw new Error('rng.pick used'); },
  d6: () => { throw new Error('rng.d6 used'); },
};

function game(count: 2 | 3 | 4, rules: Partial<SnakeRules> = {}, current = 0): SnakeGameState {
  const g = createGame({ board: board(), playerCount: count, rules: { ...DEFAULT_SNAKE_RULES, ...rules } });
  g.current = current;
  return g;
}
const has = (events: SnakeEvent[], type: string) => events.some(e => e.type === type);

console.log('--- TEST SUITE: snake_game (Exit Player in the engine) ---');

// ---- removePlayer ----
{
  const g = game(3);
  const snapshot = JSON.stringify(g);
  const r = removePlayer(g, 1, noRng);
  check('removePlayer does not change the state it is given', JSON.stringify(g) === snapshot);
  check('removing a waiting player marks them as left; the turn and the game carry on', r.state.players[1].left === true && r.state.current === 0 && r.state.status === 'playing' && has(r.events, 'left'));
}
{
  const r = removePlayer(game(3, {}, 1), 1, noRng);
  check('removing the player whose turn it is passes the turn to the next seat', r.state.current === 2 && r.state.status === 'playing');
}
{
  const r = removePlayer(game(3, {}, 0), 1, noRng);
  const next = applyRoll(r.state, 1, noRng).state;
  check('a removed player is skipped in the rotation', next.current === 2);
  const again = applyRoll(next, 1, noRng).state;
  check('the rotation wraps back to the first seat without the removed one', again.current === 0);
}
{
  const r = removePlayer(removePlayer(game(3), 1, noRng).state, 2, noRng);
  check('when only one player is left they win by default and the game ends', r.state.status === 'finished' && r.state.winners.length === 1 && r.state.winners[0] === 0 && r.state.players[0].rank === 1 && has(r.events, 'win') && has(r.events, 'gameOver'));
}
{
  const r = removePlayer(game(2), 0, noRng);
  check('in a 2-player game, removing one player makes the other the winner', r.state.status === 'finished' && r.state.winners[0] === 1 && r.state.players[1].rank === 1);
}
{
  const g = game(3);
  g.players[2].rank = 1; g.winners = [2];
  const r = removePlayer(g, 2, noRng);
  check('a player who already finished cannot be removed (nothing changes)', JSON.stringify(r.state) === JSON.stringify(g) && r.events.length === 0);
}
{
  const g = game(3, { endPolicy: 'playToEnd' });
  g.players[0].rank = 1; g.winners = [0]; g.current = 1;
  const r = removePlayer(g, 2, noRng);
  check('play-to-the-end: the last unfinished player takes the next place when the others have left', r.state.status === 'finished' && same(r.state.winners, [0, 1]));
}
{
  const g = game(3, { endPolicy: 'playToEnd' });
  g.players[0].position = 99; g.players[0].mustRollOne = false; g.current = 0;
  const left = removePlayer(g, 2, noRng).state;
  const r = applyRoll(left, 1, noRng);
  check('a removed player never gets a rank when the game ends; the winner is still recorded', r.state.status === 'finished' && r.state.players[2].rank === null && r.state.players[0].rank === 1 && r.state.winners[0] === 0);
}

// ---- playback steps ----
const names = ['Asha', 'Ravi', 'Mina'];
check('squarePath: a forward move visits every square on the way', same(squarePath(3, 7), [4, 5, 6, 7]));
check('squarePath: a bounce goes up to 100 and back down', same(squarePath(98, 97, true), [99, 100, 99, 98, 97]));
check('squarePath: a backward jump walks back one square at a time', same(squarePath(50, 47), [49, 48, 47]));
{
  const steps = buildPlayback([{ type: 'move', seat: 0, from: 2, to: 5 }, { type: 'ladder', seat: 0, from: 5, to: 25 }, { type: 'turn', from: 0, to: 1 }], names);
  check('a move that ends on a ladder hops first, then announces and climbs', steps.length === 3 && steps[0].type === 'hop' && steps[1].type === 'toast' && steps[2].type === 'slide' && (steps[2] as { kind: string }).kind === 'ladder');
  check('the ladder message names the player and the square', steps[1].type === 'toast' && /Asha/.test(steps[1].text) && /25/.test(steps[1].text));
}
{
  const steps = buildPlayback([{ type: 'move', seat: 1, from: 60, to: 62 }, { type: 'snake', seat: 1, from: 62, to: 19 }], names);
  check('a snake slides the token down to the tail', steps.some(s => s.type === 'slide' && s.kind === 'snake' && s.to === 19) && steps.some(s => s.type === 'toast' && s.tone === 'bad' && /Ravi/.test(s.text)));
}
{
  const steps = buildPlayback([{ type: 'move', seat: 0, from: 10, to: 12 }, { type: 'freeze', seat: 0 }, { type: 'extraTurn', seat: 0 }], names);
  check('Freeze and an extra turn each give a step and a message', steps.some(s => s.type === 'freeze') && steps.filter(s => s.type === 'toast').length === 2);
}
{
  const steps = buildPlayback([{ type: 'redJump', seat: 2, from: 40, to: 37, steps: -3 }], names);
  const hop = steps.find(s => s.type === 'hop') as { path: number[]; backward: boolean } | undefined;
  check('a backward Red Jump hops back and says how far', !!hop && hop.backward && same(hop.path, [39, 38, 37]) && steps.some(s => s.type === 'toast' && /-3/.test(s.text)));
}
{
  const steps = buildPlayback([{ type: 'left', seat: 1 }, { type: 'win', seat: 0, rank: 1 }, { type: 'gameOver' }], names);
  check('Exit Player removes the token; a win and the end of the game need no animation', steps.some(s => s.type === 'remove' && s.seat === 1) && steps.some(s => s.type === 'toast' && /reached 100/.test(s.text)) && !steps.some(s => (s as { type: string }).type === 'gameOver'));
}
{
  const steps = buildPlayback([{ type: 'blocked', seat: 0, reason: 'overshoot' }, { type: 'headsMoved', moves: [] }], names);
  check('a blocked roll and moving snake heads are announced', steps.some(s => s.type === 'toast' && /exact/.test(s.text)) && steps.some(s => s.type === 'headsMoved'));
}
function same(a: unknown, b: unknown) { return JSON.stringify(a) === JSON.stringify(b); }

console.log(`\n🎉 All ${passed} snake_game checks passed!`);
