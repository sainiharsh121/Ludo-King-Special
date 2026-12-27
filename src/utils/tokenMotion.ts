/**
 * Token motion engine shared by Ludo and Snakes & Ladders.
 *
 * A move is turned into a list of densely sampled transform keyframes (position + jump lift + squash/stretch)
 * and played with the Web Animations API. Only `transform` is animated, so the browser runs it on the compositor
 * at the screen's own refresh rate (60 / 90 / 120 Hz) instead of re-laying out the board every frame.
 */

export type MotionKind =
  /** one cell to the next: a small parabolic hop with a soft landing */
  | 'hop'
  /** leaving the yard / entering the board: crouch, slow high arc with a scale pop, squash on landing */
  | 'unlock'
  /** steady constant-speed glide, no jump (capture rewind) */
  | 'rewind'
  /** smooth eased glide, no jump (tokens making room, leaving the board) */
  | 'glide'
  /** long eased travel (ladder climb / snake bite) */
  | 'slide';

export interface MotionPoint {
  /** percent of the layer width */
  x: number;
  /** percent of the layer height */
  y: number;
}

export type MotionFrame = {
  offset: number;
  transform: string;
};

/** Normal pawn speed is 250 ms per cell, so an unlock takes about 675 ms: slow enough to read, never sluggish. */
export const getUnlockMs = (pawnSpeedMs: number): number => Math.round(Math.max(260, pawnSpeedMs * 2.7));

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/**
 * Size in CSS pixels of the area the percent positions refer to. The moving element itself is a 0x0 point
 * (a full-size layer would stick out of the board when shifted or scaled, grow the scroll area and make the
 * whole screen jump), so percentages are turned into pixels here.
 */
export interface MotionBox {
  w: number;
  h: number;
}

const toPx = (p: MotionPoint, box: MotionBox) => ({ x: (p.x / 100) * box.w, y: (p.y / 100) * box.h });

export const baseTransform = (p: MotionPoint, box: MotionBox) => {
  const q = toPx(p, box);
  return `translate3d(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px, 0)`;
};

const frameTransform = (p: MotionPoint, box: MotionBox, liftPx: number, sx: number, sy: number) => {
  const q = toPx(p, box);
  return `translate3d(${q.x.toFixed(2)}px, ${(q.y - liftPx).toFixed(2)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
};

/** Where the token is (without lift) at time fraction t of a move. Used to start a new move from an in-flight one. */
export function pointAt(kind: MotionKind, from: MotionPoint, to: MotionPoint, t: number): MotionPoint {
  const u = progress(kind, clamp01(t));
  return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) };
}

/** Travel progress (0..1) at time fraction t. */
function progress(kind: MotionKind, t: number): number {
  switch (kind) {
    case 'rewind':
      return t;
    case 'glide':
    case 'slide':
      return easeInOutCubic(t);
    case 'hop':
      // travel happens in the first 86 %, the rest is the landing squash
      return easeInOutSine(clamp01(t / 0.86));
    case 'unlock':
      // 0-14 % crouch in place, 14-80 % flight, 80-100 % landing squash and settle
      return easeInOutCubic(clamp01((t - 0.14) / 0.66));
  }
}

/**
 * Builds the keyframes of one move. `arcPx` is the jump height of a normal hop in CSS pixels
 * (the unlock jump is about 3x higher). Samples are dense enough that the linear interpolation the browser does
 * between them is indistinguishable from the real curve, even at 120 fps.
 */
export function buildMotionFrames(kind: MotionKind, from: MotionPoint, to: MotionPoint, arcPx: number, box: MotionBox): MotionFrame[] {
  const samples = kind === 'unlock' ? 48 : kind === 'slide' ? 40 : 28;
  const frames: MotionFrame[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = pointAt(kind, from, to, t);
    let lift = 0;
    let sx = 1;
    let sy = 1;

    if (kind === 'hop') {
      if (t <= 0.86) {
        const u = t / 0.86;
        lift = arcPx * 4 * u * (1 - u);
        const stretch = Math.sin(Math.PI * u);
        sx = 1 - 0.035 * stretch;
        sy = 1 + 0.06 * stretch;
      } else {
        // soft landing: a quick squash that springs back
        const s = Math.sin(Math.PI * ((t - 0.86) / 0.14));
        sx = 1 + 0.07 * s;
        sy = 1 - 0.08 * s;
      }
    } else if (kind === 'unlock') {
      const high = arcPx * 3.2;
      if (t < 0.14) {
        // anticipation: crouch before the jump
        const s = Math.sin((Math.PI / 2) * (t / 0.14));
        sx = 1 + 0.12 * s;
        sy = 1 - 0.16 * s;
      } else if (t <= 0.8) {
        const u = (t - 0.14) / 0.66;
        lift = high * 4 * u * (1 - u);
        // pop: grows while rising, shrinks back while falling (overshoot comes from easeOutBack)
        const rise = easeOutBack(clamp01(u / 0.5));
        const pop = u <= 0.5 ? 1 + 0.22 * rise : 1 + 0.22 * (1 - easeInOutSine((u - 0.5) / 0.5));
        const stretch = Math.sin(Math.PI * u);
        sx = pop * (1 - 0.05 * stretch);
        sy = pop * (1 + 0.08 * stretch);
        // release from the crouch blends into the stretch
        if (u < 0.12) {
          const k = u / 0.12;
          sx = lerp(1.12, sx, k);
          sy = lerp(0.84, sy, k);
        }
      } else {
        // landing squash, then a small damped wobble to rest
        const k = (t - 0.8) / 0.2;
        const wobble = Math.sin(Math.PI * 2 * k) * Math.exp(-4 * k);
        sx = 1 + 0.14 * wobble;
        sy = 1 - 0.16 * wobble;
      }
    } else if (kind === 'slide') {
      // a light lift so a long travel reads as "carried", not dragged
      lift = arcPx * 0.6 * Math.sin(Math.PI * progress('slide', t));
    }

    frames.push({ offset: t, transform: frameTransform(p, box, lift, sx, sy) });
  }
  return frames;
}

/**
 * One continuous move through every point of `points` (a capture rewind retracing the track). Keyframe offsets are
 * spaced by distance, so the speed is the same on every cell and on the last, longer hop into the yard socket.
 * Played as a single animation: no restart per cell, so nothing can stutter or jump back between cells.
 */
export function buildPathFrames(points: MotionPoint[], box: MotionBox): MotionFrame[] {
  const px = points.map(p => toPx(p, box));
  const dist: number[] = [0];
  for (let i = 1; i < px.length; i++) {
    dist.push(dist[i - 1] + Math.hypot(px[i].x - px[i - 1].x, px[i].y - px[i - 1].y));
  }
  const total = dist[dist.length - 1] || 1;
  const frames: MotionFrame[] = [];
  points.forEach((p, i) => {
    const offset = i === 0 ? 0 : i === points.length - 1 ? 1 : dist[i] / total;
    // keep offsets strictly increasing (two identical points in a row would otherwise share an offset)
    if (frames.length && offset <= frames[frames.length - 1].offset && i !== points.length - 1) return;
    frames.push({ offset, transform: baseTransform(p, box) });
  });
  return frames;
}

export const prefersReducedMotion =(): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
