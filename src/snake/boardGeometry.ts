import { squareToCell } from './board';

/**
 * Pure drawing helpers for the Snakes & Ladders board.
 * The board is drawn on a 100 x 100 grid; every square is 10 x 10 and square 1 is bottom-left.
 */

export interface Point { x: number; y: number }
export interface Segment { x1: number; y1: number; x2: number; y2: number }

const clamp = (n: number): number => Math.min(100, Math.max(0, Math.round(n * 100) / 100));

/** Centre of a square in drawing coordinates. */
export function cellCenter(square: number): Point {
  const { row, col } = squareToCell(square);
  return { x: col * 10 + 5, y: (9 - row) * 10 + 5 };
}

/** Number of key poses of the slither animation; pose k has wave phase k * 2π / SNAKE_PHASES. */
export const SNAKE_PHASES = 6;
export const snakePhase = (k: number): number => (k * 2 * Math.PI) / SNAKE_PHASES;

interface SnakeFrame { ax: number; ay: number; dx: number; dy: number; nx: number; ny: number; steps: number; amp: number; waves: number }

function frameOf(head: number, tail: number, seed: number): SnakeFrame {
  const a = cellCenter(head);
  const b = cellCenter(tail);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    ax: a.x, ay: a.y, dx, dy,
    nx: -dy / len, ny: dx / len,
    steps: Math.max(24, Math.round(len / 2)),
    amp: Math.min(2.8, len / 8),
    waves: 2 + (Math.abs(seed) % 2),
  };
}

/**
 * Centre line of the body at position t (0 = head, 1 = tail). The sideways wave dies out at both
 * ends, so the head and the tail stay on their squares while the middle slithers as `phase` grows.
 */
function spinePoint(f: SnakeFrame, t: number, phase: number): Point {
  const off = Math.sin(t * Math.PI * f.waves - phase) * f.amp * Math.sin(Math.PI * t);
  return { x: f.ax + f.dx * t + f.nx * off, y: f.ay + f.dy * t + f.ny * off };
}

/** Half the body width at position t: a thick, muscular front tapering to a fine tail tip. */
function bodyHalf(t: number): number {
  return 0.15 + 1.7 * Math.pow(1 - t, 0.75);
}

/**
 * A tapered, wavy snake body from its head square to its tail square, as an SVG `points` string.
 * About 3.7 units wide at the neck and a fine point at the tail; `seed` varies the number of waves and
 * `phase` (radians) moves the wave along the body for the slither animation.
 */
export function snakePolygon(head: number, tail: number, seed: number, phase = 0): string {
  const f = frameOf(head, tail, seed);
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= f.steps; i++) {
    const t = i / f.steps;
    const c = spinePoint(f, t, phase);
    const half = bodyHalf(t);
    left.push(`${clamp(c.x + f.nx * half)},${clamp(c.y + f.ny * half)}`);
    right.push(`${clamp(c.x - f.nx * half)},${clamp(c.y - f.ny * half)}`);
  }
  return [...left, ...right.reverse()].join(' ');
}

/** The centre line of the body between t = from and t = to, as an SVG `points` string (for scale patterns). */
export function snakeSpine(head: number, tail: number, seed: number, phase = 0, from = 0, to = 1): string {
  const f = frameOf(head, tail, seed);
  const steps = Math.max(12, Math.round(f.steps * (to - from)));
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const c = spinePoint(f, from + ((to - from) * i) / steps, phase);
    pts.push(`${clamp(c.x)},${clamp(c.y)}`);
  }
  return pts.join(' ');
}

/** Direction the head faces (degrees, SVG rotate convention) at a wave phase; follows the neck so the head turns with the body. */
export function snakeHeadAngle(head: number, tail: number, seed: number, phase = 0): number {
  const f = frameOf(head, tail, seed);
  const angleAt = (p: number): number => {
    const neck = spinePoint(f, 0.07, p);
    const h = spinePoint(f, 0, p);
    return (Math.atan2(h.y - neck.y, h.x - neck.x) * 180) / Math.PI;
  };
  const base = angleAt(0);
  if (phase === 0) return Math.round(base * 10) / 10;
  let delta = angleAt(phase) - base;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return Math.round((base + delta) * 10) / 10;
}

/** Two rails (2.4 units apart) and evenly spaced rungs for a ladder from `base` up to `top`. */
export function ladderParts(base: number, top: number): { rails: [Segment, Segment]; rungs: Segment[] } {
  const a = cellCenter(base);
  const b = cellCenter(top);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = 1.2;

  const rail = (sign: number): Segment => ({
    x1: clamp(a.x + nx * half * sign), y1: clamp(a.y + ny * half * sign),
    x2: clamp(b.x + nx * half * sign), y2: clamp(b.y + ny * half * sign),
  });

  const count = Math.max(2, Math.floor(len / 6));
  const rungs: Segment[] = [];
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    rungs.push({
      x1: clamp(cx + nx * half), y1: clamp(cy + ny * half),
      x2: clamp(cx - nx * half), y2: clamp(cy - ny * half),
    });
  }
  return { rails: [rail(1), rail(-1)], rungs };
}
