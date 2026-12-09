let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) { console.error(`❌ FAIL: ${name}`); process.exit(1); }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

import { squareToCell, cellToSquare, rowOfSquare, validateBoard } from '../src/snake/board';
import { BoardLayout } from '../src/snake/types';
import { SNAKE_BOARDS, getBoard, SNAKE_BOARD_STORAGE_KEY, loadSnakeBoardId, saveSnakeBoardId } from '../src/snake/boards';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('--- TEST SUITE: snake board geometry and validator ---');

// ---- geometry ----
check('square 1 is bottom-left', same(squareToCell(1), { row: 0, col: 0 }));
check('square 10 is bottom-right', same(squareToCell(10), { row: 0, col: 9 }));
check('square 11 is above square 10', same(squareToCell(11), { row: 1, col: 9 }));
check('square 20 is on the left of row 2', same(squareToCell(20), { row: 1, col: 0 }));
check('square 21 is above square 20', same(squareToCell(21), { row: 2, col: 0 }));
check('square 91 is top-right, 100 is top-left', same(squareToCell(91), { row: 9, col: 9 }) && same(squareToCell(100), { row: 9, col: 0 }));
{
  let ok = true;
  for (let n = 1; n <= 100; n++) {
    const c = squareToCell(n);
    if (cellToSquare(c.row, c.col) !== n) ok = false;
  }
  check('cellToSquare reverses squareToCell for all 100 squares', ok);
}
check('rowOfSquare gives the row number from the bottom', rowOfSquare(10) === 0 && rowOfSquare(11) === 1 && rowOfSquare(100) === 9);

// ---- validator ----
const layout = (p: Partial<BoardLayout>): BoardLayout => ({
  id: 'classic', name: 'Test', blurb: 'test', snakes: [], ladders: [], freeze: [], redJump: [], movingSnakes: false, ...p,
});

const example = layout({
  snakes: [{ head: 62, tail: 19 }, { head: 97, tail: 78 }],
  ladders: [{ base: 4, top: 25 }, { base: 28, top: 84 }],
});
check('the example board (ladders 4->25, 28->84; snakes 62->19, 97->78) is valid', validateBoard(example).length === 0);

const invalid = (name: string, p: Partial<BoardLayout>) =>
  check(`invalid: ${name}`, validateBoard(layout(p)).length > 0);

invalid('a snake tail on a ladder base (chaining)', { snakes: [{ head: 62, tail: 28 }], ladders: [{ base: 28, top: 84 }] });
invalid('a ladder top on a snake head', { snakes: [{ head: 62, tail: 19 }], ladders: [{ base: 4, top: 62 }] });
invalid('two snakes with the same tail', { snakes: [{ head: 62, tail: 19 }, { head: 77, tail: 19 }] });
invalid('a ladder with base >= top', { ladders: [{ base: 30, top: 30 }] });
invalid('a snake with head <= tail', { snakes: [{ head: 30, tail: 40 }] });
invalid('a snake head on 100', { snakes: [{ head: 100, tail: 50 }] });
invalid('a ladder base on 1', { ladders: [{ base: 1, top: 40 }] });
invalid('a snake head and tail in the same row', { snakes: [{ head: 58, tail: 52 }] });
invalid('a power square on 1', { freeze: [1] });
invalid('a power square on 100', { redJump: [100] });
invalid('a power square on a snake head', { snakes: [{ head: 62, tail: 19 }], freeze: [62] });
invalid('a square number outside 1..100', { ladders: [{ base: 5, top: 101 }] });
invalid('a non-integer square number', { snakes: [{ head: 62.5, tail: 19 }] });

// ---- the three boards ----
check('boards are moving, classic, pit in that order, each with a name and blurb', same(SNAKE_BOARDS.map(b => b.id), ['moving', 'classic', 'pit']) && SNAKE_BOARDS.every(b => b.name.length > 0 && b.blurb.length > 0));
check('all three boards pass validation', SNAKE_BOARDS.every(b => validateBoard(b).length === 0));
{
  const counts = (id: 'moving' | 'classic' | 'pit') => {
    const b = getBoard(id);
    return [b.snakes.length, b.ladders.length, b.freeze.length, b.redJump.length, b.movingSnakes];
  };
  check('Moving Snakes: 7 snakes, 7 ladders, 3 freeze, 2 red jump, snakes move', same(counts('moving'), [7, 7, 3, 2, true]));
  check('Classic: 8 snakes, 8 ladders, no powers, snakes fixed', same(counts('classic'), [8, 8, 0, 0, false]));
  check('Snake Pit: 12 snakes, 6 ladders, 3 freeze, 3 red jump, snakes move', same(counts('pit'), [12, 6, 3, 3, true]));
}
{
  const rows = (id: 'moving' | 'pit') => new Set(getBoard(id).snakes.map(s => rowOfSquare(s.head)));
  const shared = [...rows('moving')].filter(r => rows('pit').has(r));
  check('Snake Pit has more snakes than Moving Snakes, in different rows', getBoard('pit').snakes.length > getBoard('moving').snakes.length && shared.length === 0);
}

// ---- selected board storage ----
store.clear();
check('no saved board gives Moving Snakes', loadSnakeBoardId() === 'moving');
saveSnakeBoardId('pit');
check('a saved board is loaded back', loadSnakeBoardId() === 'pit' && store.get(SNAKE_BOARD_STORAGE_KEY) === 'pit' && SNAKE_BOARD_STORAGE_KEY === 'ludo_snake_board');
store.set(SNAKE_BOARD_STORAGE_KEY, 'banana');
check('an unknown saved board falls back to Moving Snakes', loadSnakeBoardId() === 'moving');

console.log(`\n🎉 All ${passed} snake_board checks passed!`);
