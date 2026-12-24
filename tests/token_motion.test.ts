// Token motion engine: smooth hop / unlock / slide keyframes shared by Ludo and Snakes & Ladders.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildMotionFrames, getUnlockMs, pointAt, MotionKind } from '../src/utils/tokenMotion';

const parse = (t: string) => {
  // box below is 100 x 100 px, so px == percent; y carries the lift, so lift = (path y) - (frame y)
  const m = t.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\) scale\(([-\d.]+), ([-\d.]+)\)/);
  assert.ok(m, `frame parses: ${t}`);
  return { x: +m[1], y: 20, lift: 20 - +m[2], sx: +m[3], sy: +m[4] };
};

const BOX = { w: 100, h: 100 };
const from = { x: 10, y: 20 };
const to = { x: 30, y: 20 };

for (const kind of ['hop', 'unlock', 'rewind', 'glide', 'slide'] as MotionKind[]) {
  const frames = buildMotionFrames(kind, from, to, 10, BOX);
  const first = parse(frames[0].transform);
  const last = parse(frames[frames.length - 1].transform);
  assert.equal(frames[0].offset, 0, `${kind}: starts at offset 0`);
  assert.equal(frames[frames.length - 1].offset, 1, `${kind}: ends at offset 1`);
  assert.ok(Math.abs(first.x - 10) < 1e-6 && Math.abs(first.y - 20) < 1e-6, `${kind}: starts at the origin cell`);
  assert.ok(Math.abs(last.x - 30) < 1e-6 && Math.abs(last.y - 20) < 1e-6, `${kind}: ends exactly on the target cell`);
  assert.ok(Math.abs(last.lift) < 1e-6 && Math.abs(last.sx - 1) < 1e-3 && Math.abs(last.sy - 1) < 1e-3, `${kind}: settles with no lift and no squash`);
  assert.ok(frames.length >= 29, `${kind}: densely sampled (${frames.length} frames) so it stays smooth at 120 fps`);

  // the path never moves backwards along x (no jitter)
  let prevX = -Infinity;
  for (const f of frames) {
    const p = parse(f.transform);
    assert.ok(p.x >= prevX - 1e-6, `${kind}: x never steps back`);
    prevX = p.x;
  }
}

// hop: a real arc, highest near the middle
const hop = buildMotionFrames('hop', from, to, 10, BOX).map(f => parse(f.transform));
const hopPeak = Math.max(...hop.map(f => f.lift));
assert.ok(hopPeak > 9 && hopPeak <= 10.01, `hop peaks at the arc height (${hopPeak})`);

// unlock: crouches first (stays in place, squashed), then jumps much higher than a hop, with a scale pop
const unlock = buildMotionFrames('unlock', from, to, 10, BOX).map(f => parse(f.transform));
const crouch = unlock.filter((_, i) => i / (unlock.length - 1) < 0.14);
assert.ok(crouch.every(f => Math.abs(f.x - 10) < 1e-6), 'unlock: no travel during the crouch');
assert.ok(crouch.some(f => f.sy < 0.9), 'unlock: squashes down before the jump');
const unlockPeak = Math.max(...unlock.map(f => f.lift));
assert.ok(unlockPeak > hopPeak * 2.5, `unlock jumps far higher than a hop (${unlockPeak} vs ${hopPeak})`);
assert.ok(Math.max(...unlock.map(f => f.sx)) > 1.15, 'unlock: token pops bigger in the air');

// rewind: straight, steady glide (no lift)
assert.ok(buildMotionFrames('rewind', from, to, 10, BOX).every(f => Math.abs(parse(f.transform).lift) < 1e-6), 'rewind has no jump');

// in-flight restart point lies between the cells
const mid = pointAt('hop', from, to, 0.43);
assert.ok(mid.x > 10 && mid.x < 30, 'pointAt gives an in-between position for a move that is cut short');

// unlock is slower than a hop but scales with the speed setting
assert.equal(getUnlockMs(250), 675, 'normal speed: unlock takes about 675 ms');
assert.ok(getUnlockMs(50) < getUnlockMs(250) && getUnlockMs(50) >= 260, 'turbo speed keeps the unlock short');

// the moving element is a 0x0 point, so moving/scaling it can never grow the scroll area (screen zoom/shake bug)
const smooth = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SmoothToken.tsx'), 'utf8');
assert.ok(/width: 0,\s*height: 0,/.test(smooth) && !smooth.includes('inset-0'), 'SmoothToken is a 0x0 point, not a full-size layer');
assert.ok(buildMotionFrames('unlock', from, to, 10, BOX).every(f => !f.transform.includes('%')), 'frames are in px (no percent of a full-size layer)');

// wiring: both games use the shared engine, and App gives the unlock jump its own duration
const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
const board = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LudoBoard.tsx'), 'utf8');
const snake = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SnakeGameScreen.tsx'), 'utf8');
assert.ok(app.includes('getUnlockMs(rules.pawnSpeedMs)') && app.includes('isUnlocking: unlocking'), 'App plays a slow unlock jump when a token leaves the yard');
assert.ok(board.includes('<SmoothToken') && board.includes("'unlock'"), 'Ludo board animates with SmoothToken including the unlock kind');
assert.ok(snake.includes('<SmoothToken') && snake.includes("kind: 'unlock'"), 'Snakes & Ladders tokens use SmoothToken and jump onto START with the unlock motion');

console.log('✅ PASS: token motion (hop / unlock / rewind / slide) is smooth, settles exactly, and is wired into both games');
