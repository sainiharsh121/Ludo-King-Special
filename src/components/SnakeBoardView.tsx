import React from 'react';
import { Zap } from 'lucide-react';
import { BoardLayout } from '../snake/types';
import { squareToCell } from '../snake/board';
import { snakePolygon, snakeSpine, snakeHeadAngle, snakePhase, SNAKE_PHASES, ladderParts, cellCenter } from '../snake/boardGeometry';

interface SnakeBoardViewProps {
  layout: BoardLayout;
  /** Show the square numbers and the START / FINISH labels (large views only). */
  showNumbers?: boolean;
  className?: string;
  label?: string;
}

const SNAKE_COLOURS = ['var(--snake-s1)', 'var(--snake-s2)', 'var(--snake-s3)', 'var(--snake-s4)'];

/** Scale-pattern layers along the body: [from, to] along the spine, dot size and dot spacing. */
const SCALE_BANDS: { from: number; to: number; w: number; gap: number }[] = [
  { from: 0.08, to: 0.4, w: 1.75, gap: 2.6 },
  { from: 0.4, to: 0.7, w: 1.2, gap: 2 },
  { from: 0.7, to: 0.96, w: 0.7, gap: 1.4 },
];

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const phases = Array.from({ length: SNAKE_PHASES + 1 }, (_, k) => snakePhase(k));

/**
 * One snake: a tapered body with a darker outline, a dorsal stripe and two layers of scale dots, then a head with
 * slit-pupil eyes, nostrils and a flicking forked tongue. When `animate` is on, the body slithers (the wave runs from
 * head to tail while head and tail stay on their squares), the scales and stripe ride along and the head turns with the neck.
 */
const SnakeFigure: React.FC<{ head: number; tail: number; index: number; colour: string; animate: boolean }> = ({ head, tail, index, colour, animate }) => {
  const h = cellCenter(head);
  const dur = `${(2.8 + (index % 3) * 0.5).toFixed(1)}s`;
  const begin = `-${(index * 0.9).toFixed(1)}s`;
  const loop = { dur, begin, repeatCount: 'indefinite' } as const;
  const frames = (make: (phase: number) => string): string => phases.map(make).join(';');
  const angle0 = snakeHeadAngle(head, tail, index, 0);

  return (
    <g>
      <polygon points={snakePolygon(head, tail, index)} strokeLinejoin="round" strokeWidth="0.35" style={{ fill: colour, stroke: 'var(--snake-frame-edge)' }}>
        {animate && <animate attributeName="points" values={frames(p => snakePolygon(head, tail, index, p))} {...loop} />}
      </polygon>

      {/* dorsal stripe */}
      <polyline points={snakeSpine(head, tail, index, 0, 0.06, 0.97)} fill="none" strokeLinecap="round" strokeWidth="0.5" style={{ stroke: 'var(--snake-eye)', opacity: 0.22 }}>
        {animate && <animate attributeName="points" values={frames(p => snakeSpine(head, tail, index, p, 0.06, 0.97))} {...loop} />}
      </polyline>

      {/* scale dots: dark blotches with a lighter dot between them */}
      {SCALE_BANDS.map((band, bi) => (
        <g key={bi} fill="none" strokeLinecap="round">
          <polyline points={snakeSpine(head, tail, index, 0, band.from, band.to)} strokeWidth={band.w} strokeDasharray={`0 ${band.gap}`} style={{ stroke: 'var(--snake-frame-edge)', opacity: 0.38 }}>
            {animate && <animate attributeName="points" values={frames(p => snakeSpine(head, tail, index, p, band.from, band.to))} {...loop} />}
          </polyline>
          <polyline points={snakeSpine(head, tail, index, 0, band.from, band.to)} strokeWidth={band.w * 0.35} strokeDasharray={`0 ${band.gap}`} strokeDashoffset={-band.gap / 2} style={{ stroke: 'var(--snake-eye)', opacity: 0.55 }}>
            {animate && <animate attributeName="points" values={frames(p => snakeSpine(head, tail, index, p, band.from, band.to))} {...loop} />}
          </polyline>
        </g>
      ))}

      {/* head */}
      <g transform={`translate(${h.x} ${h.y})`}>
        <g transform={animate ? undefined : `rotate(${angle0})`}>
          {animate && <animateTransform attributeName="transform" type="rotate" values={frames(p => String(snakeHeadAngle(head, tail, index, p)))} {...loop} />}
          <path
            className={animate ? 'snake-tongue' : undefined}
            d="M3 0 L5 0 M5 0 L6 -0.8 M5 0 L6 0.8"
            fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.28"
            style={{ stroke: 'var(--ui-modal-loser)' }}
          />
          <ellipse cx="0.5" cy="0" rx="3.1" ry="2.25" strokeWidth="0.35" style={{ fill: colour, stroke: 'var(--snake-frame-edge)' }} />
          <ellipse cx="0.3" cy="-0.7" rx="1.9" ry="0.7" style={{ fill: 'var(--snake-eye)', opacity: 0.2 }} />
          {[-1, 1].map(side => (
            <g key={side}>
              <circle cx="1.3" cy={side * 1.2} r="0.65" style={{ fill: 'var(--snake-eye)', stroke: 'var(--snake-frame-edge)' }} strokeWidth="0.15" />
              <ellipse cx="1.4" cy={side * 1.2} rx="0.15" ry="0.5" style={{ fill: 'var(--snake-frame-edge)' }} />
              <circle cx="2.9" cy={side * 0.5} r="0.15" style={{ fill: 'var(--snake-frame-edge)' }} />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
};

/**
 * Draws any Snakes & Ladders board: wooden frame, checkered squares, ladders, slithering snakes and the
 * Freeze / Red Jump squares (the same icons as the Pass N Play board). Board colours come from the --snake-* CSS variables.
 */
export const SnakeBoardView: React.FC<SnakeBoardViewProps> = ({ layout, showNumbers = false, className = '', label }) => {
  const squares = Array.from({ length: 100 }, (_, i) => i + 1);
  const animateSnakes = showNumbers && !prefersReducedMotion();

  return (
    <svg
      viewBox="0 0 108 108"
      role="img"
      aria-label={label ?? `${layout.name} board`}
      className={`block w-full h-auto select-none ${className}`}
    >
      {/* wooden frame */}
      <rect x="0.6" y="0.6" width="106.8" height="106.8" rx="5" style={{ fill: 'var(--snake-frame)', stroke: 'var(--snake-frame-edge)' }} strokeWidth="1.2" />
      <rect x="3" y="3" width="102" height="102" rx="1.5" fill="none" style={{ stroke: 'var(--snake-frame-edge)' }} strokeWidth="0.6" />

      <g transform="translate(4 4)">
        {/* squares */}
        {squares.map(n => {
          const { row, col } = squareToCell(n);
          const x = col * 10;
          const y = (9 - row) * 10;
          const dark = (row + col) % 2 === 0;
          return (
            <g key={n}>
              <rect x={x} y={y} width="10" height="10" style={{ fill: dark ? 'var(--snake-board-dark)' : 'var(--snake-board-light)' }} />
              {showNumbers && (
                <text
                  x={x + 1}
                  y={y + 3.4}
                  fontSize="2.8"
                  fontWeight="700"
                  style={{ fill: dark ? 'var(--snake-board-light)' : 'var(--snake-board-dark)' }}
                >
                  {n}
                </text>
              )}
            </g>
          );
        })}

        {showNumbers && (
          <>
            <text x="5" y="97.4" textAnchor="middle" fontSize="2.2" fontWeight="800" style={{ fill: 'var(--snake-board-light)' }}>START</text>
            <text x="5" y="9.4" textAnchor="middle" fontSize="2.2" fontWeight="800" style={{ fill: 'var(--snake-board-light)' }}>FINISH</text>
          </>
        )}

        {/* finish flag on square 100 */}
        {(() => {
          const c = cellCenter(100);
          const ox = c.x - 5;
          const oy = c.y - 5;
          const checks: React.ReactNode[] = [];
          for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
            checks.push(<rect key={`${r}-${k}`} x={ox + 4.6 + k * 0.8} y={oy + 4.0 + r * 0.8} width="0.8" height="0.8" style={{ fill: (r + k) % 2 === 0 ? 'var(--snake-frame-edge)' : 'var(--snake-board-light)' }} />);
          }
          return (
            <g data-testid="finish-flag">
              <title>Finish</title>
              <line x1={ox + 4.6} y1={oy + 3.7} x2={ox + 4.6} y2={oy + 8.4} style={{ stroke: 'var(--snake-frame-edge)' }} strokeWidth="0.6" strokeLinecap="round" />
              <circle cx={ox + 4.6} cy={oy + 3.7} r="0.5" style={{ fill: 'var(--accent-gold)' }} />
              {checks}
              <rect x={ox + 4.6} y={oy + 4.0} width="4.8" height="3.2" fill="none" style={{ stroke: 'var(--snake-frame-edge)' }} strokeWidth="0.3" />
            </g>
          );
        })()}

        {/* ladders */}
        {layout.ladders.map(l => {
          const parts = ladderParts(l.base, l.top);
          return (
            <g key={`ladder-${l.base}`} strokeLinecap="round">
              {parts.rungs.map((r, i) => (
                <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} style={{ stroke: 'var(--snake-ladder-rung)' }} strokeWidth="0.7" />
              ))}
              {parts.rails.map((r, i) => (
                <line key={`rail-${i}`} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} style={{ stroke: 'var(--snake-ladder)' }} strokeWidth="0.9" />
              ))}
            </g>
          );
        })}

        {/* snakes */}
        {layout.snakes.map((s, i) => (
          <SnakeFigure key={`snake-${s.head}`} head={s.head} tail={s.tail} index={i} colour={SNAKE_COLOURS[i % SNAKE_COLOURS.length]} animate={animateSnakes} />
        ))}

        {/* Freeze squares: the same ice crystal picture as the Pass N Play board */}
        {layout.freeze.map(sq => {
          const c = cellCenter(sq);
          return (
            <image
              key={`freeze-${sq}`}
              href="/freeze_crystal.png"
              x={c.x - 3.6}
              y={c.y - 3.6}
              width="7.2"
              height="7.2"
              preserveAspectRatio="xMidYMid meet"
              className={showNumbers ? 'animate-pulse' : undefined}
              style={{ filter: 'drop-shadow(0 0 0.7px rgba(120, 210, 255, 0.95))' }}
            >
              <title>Freeze</title>
            </image>
          );
        })}

        {/* Red Jump squares: the same orange-red lightning bolt (with the dual-direction mark) as Pass N Play */}
        {layout.redJump.map(sq => {
          const c = cellCenter(sq);
          return (
            <g key={`red-${sq}`} className={showNumbers ? 'snake-jump-bob' : undefined}>
              <Zap
                x={c.x - 2.9}
                y={c.y - 2.9}
                width={5.8}
                height={5.8}
                strokeWidth={1.8}
                style={{ color: 'var(--grid-line)', fill: 'var(--ui-modal-loser)' }}
              />
              <text x={c.x + 2.9} y={c.y + 3.4} textAnchor="middle" fontSize="2.6" fontWeight="900" style={{ fill: 'var(--snake-eye)' }}>
                {'⇄'}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
};
