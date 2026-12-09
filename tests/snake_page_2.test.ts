import fs from 'fs';
import path from 'path';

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

import { cellCenter, snakePolygon, ladderParts } from '../src/snake/boardGeometry';
import { SNAKE_BOARDS } from '../src/snake/boards';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const read = (p: string) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
const numbersIn = (s: string) => (s.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const inBoard = (n: number) => n >= 0 && n <= 100;

console.log('--- TEST SUITE: snake_page_2 (geometry, board view, rules tab, board page) ---');

// ---- geometry ----
check('square centres: 1 bottom-left, 10 bottom-right, 11 above 10, 100 top-left',
  same(cellCenter(1), { x: 5, y: 95 }) && same(cellCenter(10), { x: 95, y: 95 }) && same(cellCenter(11), { x: 95, y: 85 }) && same(cellCenter(100), { x: 5, y: 5 }));
{
  let ok = true;
  for (let n = 1; n <= 100; n++) { const c = cellCenter(n); if (c.x < 5 || c.x > 95 || c.y < 5 || c.y > 95) ok = false; }
  check('every square centre lies inside the board', ok);
}
{
  const pts = snakePolygon(96, 75, 0);
  const pairs = pts.trim().split(/\s+/);
  check('a snake body is a polygon with at least 20 points, all inside the board', pairs.length >= 20 && pairs.every(p => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(p)) && numbersIn(pts).every(inBoard));
}
{
  let ok = true;
  let shortOk = true;
  for (const b of SNAKE_BOARDS) {
    b.snakes.forEach((s, i) => {
      const pts = snakePolygon(s.head, s.tail, i);
      if (!numbersIn(pts).every(inBoard) || pts.trim().split(/\s+/).length < 20) ok = false;
    });
    for (const l of b.ladders) {
      const parts = ladderParts(l.base, l.top);
      const nums = [...parts.rails, ...parts.rungs].flatMap(r => [r.x1, r.y1, r.x2, r.y2]);
      if (parts.rails.length !== 2 || parts.rungs.length < 2 || !nums.every(inBoard)) ok = false;
    }
  }
  if (snakePolygon(17, 9, 3).trim().split(/\s+/).length < 20) shortOk = false;
  check('every snake and ladder of all three boards is drawn inside the board (>= 20 points, 2 rails, >= 2 rungs)', ok);
  check('even a short snake (17 -> 9) gets a smooth body', shortOk);
}

// ---- colours ----
{
  const css = read('src/index.css');
  const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
  const names = ['board-dark', 'board-light', 'frame', 'frame-edge', 'ladder', 'ladder-rung', 's1', 's2', 's3', 's4', 'eye'];
  check('index.css :root defines every --snake-* colour', names.every(n => new RegExp(`--snake-${n}\s*:`).test(root)));
}

// ---- SnakeBoardView ----
{
  const p = 'src/components/SnakeBoardView.tsx';
  check('SnakeBoardView.tsx exists', fs.existsSync(path.resolve(process.cwd(), p)));
  const v = read(p);
  check('SnakeBoardView is exported and uses the drawing geometry', /export const SnakeBoardView/.test(v) && /from '\.\.\/snake\/boardGeometry'/.test(v));
  check('board squares use the dark/light board colours', /var\(--snake-board-dark\)/.test(v) && /var\(--snake-board-light\)/.test(v));
  check('board is an accessible 108-unit square svg with START and FINISH labels', /viewBox="0 0 108 108"/.test(v) && /role="img"/.test(v) && /FINISH/.test(v) && /START/.test(v));
  check('board draws snakes, ladders, Freeze squares and Red Jump squares from the layout', /layout\.snakes/.test(v) && /layout\.ladders/.test(v) && /layout\.freeze/.test(v) && /layout\.redJump/.test(v));
  check('SnakeBoardView has no raw hex colours', !/#[0-9a-fA-F]{3,8}\b/.test(v));
  check('Freeze squares use the same crystal picture as Pass N Play', /\/freeze_crystal\.png/.test(v) && fs.existsSync(path.resolve(process.cwd(), 'public/freeze_crystal.png')));
  check('Red Jump squares use the same lightning bolt as Pass N Play (orange-red Zap with the dual arrow mark)', /import \{[^}]*\bZap\b[^}]*\} from 'lucide-react'/.test(v) && /var\(--ui-modal-loser\)/.test(v) && /var\(--grid-line\)/.test(v) && v.includes('\u21C4'));
  check('the old drawn disc icons are gone', !/--snake-power-freeze|--snake-power-red/.test(v));
}

// ---- Snakes & Ladders Rules tab ----
import { DEFAULT_SNAKE_RULES, loadSnakeRules, saveSnakeRules, SNAKE_RULES_STORAGE_KEY } from '../src/snake/rules';
{
  const p = 'src/components/SnakeRulesPanel.tsx';
  check('SnakeRulesPanel.tsx exists', fs.existsSync(path.resolve(process.cwd(), p)));
  const v = read(p);
  const labels = ['Finish', 'Extra turn on a 6', 'Extra turn on an overshoot 6', 'Three 6s in a row', 'Start', '3-4 player game end', 'Freeze power', 'Red Jump power', 'Snakes move after', 'Reset to defaults'];
  check('the panel has every rule row', labels.every(l => v.includes(l)));
  check('the panel offers every option text', ['Exact roll', 'Bounce back', 'Void turn', 'Back to start', 'First roll', 'Need a 1', 'First winner', 'Play to the end'].every(l => v.includes(l)));
  check('the panel loads, saves and resets the Snakes & Ladders rules', /loadSnakeRules\(/.test(v) && /saveSnakeRules\(/.test(v) && /resetSnakeRules\(/.test(v));
  check('every change goes through normalizeSnakeRules (round count is clamped)', /normalizeSnakeRules\(/.test(v));
  check('the round stepper has Decrease and Increase buttons', /aria-label="Decrease rounds"/.test(v) && /aria-label="Increase rounds"/.test(v));
  check('the overshoot row explains it only matters for exact finish (disabled in bounce mode)', /Exact finish only/.test(v));
  check('the panel has no raw hex colours', !/#[0-9a-fA-F]{3,8}\b/.test(v));
  const m = read('src/components/SetupModal.tsx');
  check('Settings has a third tab that shows the panel', /SnakeRulesPanel/.test(m) && /'snake'/.test(m) && /Snake & Ladder Rules/.test(m));
}
store.clear();
saveSnakeRules({ ...DEFAULT_SNAKE_RULES, headMoveEveryRounds: 99 });
check('a too-large round count is saved as 10 and loads back as 10', loadSnakeRules().headMoveEveryRounds === 10);
store.set(SNAKE_RULES_STORAGE_KEY, '{bad');
check('a broken saved value shows the default rules in the tab', same(loadSnakeRules(), DEFAULT_SNAKE_RULES));

// ---- snake_page_2 and navigation ----
{
  const p = 'src/components/SnakePage2Screen.tsx';
  check('SnakePage2Screen.tsx exists', fs.existsSync(path.resolve(process.cwd(), p)));
  const v = read(p);
  check('page 2 is framed by SetupShell: Choose Board with a Back-to-players button', /export const SnakePage2Screen/.test(v) && /<SetupShell/.test(v) && /title="Choose Board"/.test(v) && /backLabel="Back to players"/.test(v));
  check('page 2 shows the three boards as a radiogroup with drawn previews', /role="radiogroup"/.test(v) && /SNAKE_BOARDS\.map/.test(v) && /<SnakeBoardView/.test(v));
  check('page 2 remembers the chosen board', /loadSnakeBoardId\(/.test(v) && /saveSnakeBoardId\(/.test(v));
  check('Start saves the chosen board and calls onStart (the game screen opens)', /onStart: \(\) => void/.test(v) && /onStart\(\)/.test(v) && !/Game screen comes next/.test(v) && />\s*Start\s*</.test(v));
  check('page 2 has no raw hex colours', !/#[0-9a-fA-F]{3,8}\b/.test(v));
}
{
  const app = read('src/App.tsx');
  const nav = read('src/utils/nativeNavigation.ts');
  check('AppScreen has SNAKE_PAGE_2', /'SNAKE_PAGE_2'/.test(read('src/types/ludo.ts')));
  check('App maps the screen to the snake_page_2 hash', /SNAKE_PAGE_2: 'snake_page_2'/.test(app));
  check('App renders page 2 and Back goes to page 1', /<SnakePage2Screen[\s\S]{0,200}onBack=\{\(\) => setCurrentScreen\('SNAKE_PAGE_1'\)\}/.test(app));
  check('page 1 Play opens page 2', /<SnakePage1Screen[\s\S]{0,400}onPlay=\{\(\) => setCurrentScreen\('SNAKE_PAGE_2'\)\}/.test(app));
  check('the saved-screen whitelist includes SNAKE_PAGE_2', /'SNAKE_PAGE_2',\s*'GAME'|'SNAKE_PAGE_1',\s*'SNAKE_PAGE_2'/.test(app));
  {
    // Review focus 1: #snake_page_2 must be recognised before the generic 'snake' check, in both places
    const p2 = "hash.includes('snake_page_2')";
    const p1 = "hash.includes('snake')";
    const a1 = app.indexOf(p2), a2 = app.indexOf(p2, a1 + 1);
    const b1 = app.indexOf(p1), b2 = app.indexOf(p1, b1 + 1);
    check('#snake_page_2 is checked before the generic snake check (initial load and hash change)', a1 >= 0 && a2 > a1 && b1 > a1 && b2 > a2 && b1 < a2);
  }
  check('Android Back on page 2 goes to page 1', /case 'SNAKE_PAGE_2':\s*return \{ type: 'GO_TO', screen: 'SNAKE_PAGE_1' \}/.test(nav));
  const p1src = read('src/components/SnakePage1Screen.tsx');
  check('page 1 Play calls onPlay (the old toast is gone)', /onPlay: \(\) => void/.test(p1src) && /onPlay\(\)/.test(p1src) && !/board comes next/i.test(p1src));
}

console.log(`\n🎉 All ${passed} snake_page_2 checks passed!`);
