import React from 'react';
import { Zap } from 'lucide-react';
import { BoardLayout } from '../snake/types';
import { squareToCell } from '../snake/board';
import { snakePolygon, snakeSpine, snakeHeadAngle, ladderParts, cellCenter } from '../snake/boardGeometry';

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
  { from: 0.08, to: 0.4, w: 1.1, gap: 2.6 },
  { from: 0.4, to: 0.7, w: 0.8, gap: 2 },
  { from: 0.7, to: 0.96, w: 0.5, gap: 1.4 },
];

/**
 * One snake: a tapered body with a darker outline, a dorsal stripe and two layers of scale dots, then a head with
 * slit-pupil eyes, nostrils and a flicking forked tongue. The snake is drawn static (no animation).
 */
const SnakeFigure: React.FC<{ head: number; tail: number; index: number; colour: string }> = ({ head, tail, index, colour }) => {
  const h = cellCenter(head);
  const angle0 = snakeHeadAngle(head, tail, index, 0);

  return (
    <g>
      <polygon points={snakePolygon(head, tail, index)} strokeLinejoin="round" strokeWidth="0.35" style={{ fill: colour, stroke: 'var(--snake-frame-edge)' }} />

      {/* dorsal stripe */}
      <polyline points={snakeSpine(head, tail, index, 0, 0.06, 0.97)} fill="none" strokeLinecap="round" strokeWidth="0.5" style={{ stroke: 'var(--snake-eye)', opacity: 0.22 }} />

      {/* scale dots: dark blotches with a lighter dot between them */}
      {SCALE_BANDS.map((band, bi) => (
        <g key={bi} fill="none" strokeLinecap="round">
          <polyline points={snakeSpine(head, tail, index, 0, band.from, band.to)} strokeWidth={band.w} strokeDasharray={`0 ${band.gap}`} style={{ stroke: 'var(--snake-frame-edge)', opacity: 0.38 }} />
          <polyline points={snakeSpine(head, tail, index, 0, band.from, band.to)} strokeWidth={band.w * 0.35} strokeDasharray={`0 ${band.gap}`} strokeDashoffset={-band.gap / 2} style={{ stroke: 'var(--snake-eye)', opacity: 0.55 }} />
        </g>
      ))}

      {/* head */}
      <g transform={`translate(${h.x} ${h.y})`}>
        <g transform={`rotate(${angle0})`}>
          <path
            d="M2.5 0 L4.3 0 M4.3 0 L5.2 -0.7 M4.3 0 L5.2 0.7"
            fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.28"
            style={{ stroke: 'var(--ui-modal-loser)' }}
          />
          <ellipse cx="0.5" cy="0" rx="2.4" ry="1.6" strokeWidth="0.35" style={{ fill: colour, stroke: 'var(--snake-frame-edge)' }} />
          <ellipse cx="0.3" cy="-0.5" rx="1.5" ry="0.5" style={{ fill: 'var(--snake-eye)', opacity: 0.2 }} />
          {[-1, 1].map(side => (
            <g key={side}>
              <circle cx="1.1" cy={side * 0.85} r="0.5" style={{ fill: 'var(--snake-eye)', stroke: 'var(--snake-frame-edge)' }} strokeWidth="0.15" />
              <ellipse cx="1.2" cy={side * 0.85} rx="0.12" ry="0.4" style={{ fill: 'var(--snake-frame-edge)' }} />
              <circle cx="2.4" cy={side * 0.4} r="0.12" style={{ fill: 'var(--snake-frame-edge)' }} />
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
          <SnakeFigure key={`snake-${s.head}`} head={s.head} tail={s.tail} index={i} colour={SNAKE_COLOURS[i % SNAKE_COLOURS.length]} />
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
