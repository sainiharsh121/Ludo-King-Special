import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  MotionBox,
  MotionKind,
  MotionPoint,
  baseTransform,
  buildMotionFrames,
  buildPathFrames,
  pointAt,
  prefersReducedMotion,
} from '../utils/tokenMotion';

interface SmoothTokenProps {
  /** target position, percent of the positioned parent's width */
  x: number;
  /** target position, percent of the positioned parent's height */
  y: number;
  kind: MotionKind;
  durationMs: number;
  /** jump height of a normal hop, CSS pixels */
  arcPx?: number;
  zIndex?: number;
  /**
   * Optional waypoints (percent positions) ending at (x, y): the move goes through all of them as one continuous
   * animation (capture rewind). Without it the move is a single `kind` motion straight to (x, y).
   */
  path?: MotionPoint[];
  /** called once the token has really arrived (animation finished or skipped) */
  onArrive?: () => void;
  /**
   * The token, positioned with `absolute left-0 top-0` and centred with its own translate. The point is 0x0, so a
   * size relative to the parent must use the CSS variables `--layer-w` / `--layer-h` (the parent's size in px).
   */
  children: React.ReactNode;
}

/**
 * A 0x0, click-through point moved to (x %, y %) of its positioned parent with a GPU transform; children follow it.
 * The point takes no room, so moving or scaling it never grows the parent's scroll area (a full-size layer did,
 * which made the screen zoom and shake during a move). Every change of (x, y) plays one move built by tokenMotion;
 * a move that starts while another is still running begins from where the token is now.
 */
export const SmoothToken: React.FC<SmoothTokenProps> = ({ x, y, kind, durationMs, arcPx = 10, path, zIndex, onArrive, children }) => {
  const el = useRef<HTMLDivElement>(null);
  const box = useRef<MotionBox>({ w: 0, h: 0 });
  const [boxState, setBoxState] = useState<MotionBox>({ w: 0, h: 0 });
  const shown = useRef<MotionPoint | null>(null);
  const running = useRef<{ anim: Animation; kind: MotionKind; from: MotionPoint; to: MotionPoint; ms: number; isPath: boolean } | null>(null);
  const arriveRef = useRef(onArrive);
  arriveRef.current = onArrive;

  // Track the parent's size: positions are percentages of it.
  useLayoutEffect(() => {
    const node = el.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    const measure = () => {
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w === box.current.w && h === box.current.h) return;
      box.current = { w, h };
      setBoxState({ w, h });
      // resized while resting: re-place at the same percent position
      if (shown.current && !running.current) node.style.transform = baseTransform(shown.current, box.current);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const target = { x, y };
    const prev = shown.current;
    shown.current = target;

    // first placement, or no movement: just put it there
    if (!prev || (Math.abs(prev.x - x) < 0.001 && Math.abs(prev.y - y) < 0.001)) {
      if (!prev) node.style.transform = baseTransform(target, box.current);
      if (prev) arriveRef.current?.();
      return;
    }

    // start from the in-flight position if the previous move has not finished yet
    let from = prev;
    const cur = running.current;
    if (cur && !cur.isPath && cur.anim.playState === 'running' && cur.anim.currentTime !== null) {
      const t = Number(cur.anim.currentTime) / cur.ms;
      from = pointAt(cur.kind, cur.from, cur.to, t);
    }
    cur?.anim.cancel();
    running.current = null;

    node.style.transform = baseTransform(target, box.current);

    const ms = Math.max(1, durationMs);
    if (prefersReducedMotion() || typeof node.animate !== 'function') {
      arriveRef.current?.();
      return;
    }

    const isPath = !!path && path.length > 0;
    const frames = isPath
      ? buildPathFrames([from, ...path!.slice(0, -1), target], box.current)
      : buildMotionFrames(kind, from, target, arcPx, box.current);
    // a path glides at a steady speed with a soft start and a gentle settle into the socket
    const anim = node.animate(frames, { duration: ms, easing: isPath ? 'cubic-bezier(0.4, 0, 0.3, 1)' : 'linear' });
    running.current = { anim, kind, from, to: target, ms, isPath };
    anim.onfinish = () => {
      if (running.current?.anim === anim) running.current = null;
      arriveRef.current?.();
    };
    // a cancelled move (superseded by a newer one) does not count as an arrival
  }, [x, y]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => () => running.current?.anim.cancel(), []);

  return (
    <div
      ref={el}
      className="absolute left-0 top-0 pointer-events-none"
      style={{
        width: 0,
        height: 0,
        zIndex,
        transformOrigin: '0 0',
        backfaceVisibility: 'hidden',
        ['--layer-w' as string]: `${boxState.w}px`,
        ['--layer-h' as string]: `${boxState.h}px`,
      }}
    >
      {children}
    </div>
  );
};
