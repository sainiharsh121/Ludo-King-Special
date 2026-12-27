import React from 'react';
import { TokenPreviewSVG } from './TokenPreviewSVG';
import { PlayerColor, TokenId } from '../types/ludo';

/**
 * Ice look for a frozen token, drawn over the token itself (no text label above it).
 *  - frozen:  icy wash + moving shine (both token-shaped: copies of the token SVG), two crystals, frost on the cell
 *  - thaw:    the ice fades away and a few water drops fall off (freeze ended on its own)
 *  - shatter: the ice cracks and flies apart (a frozen token was killed)
 * The parent must be `relative` and the same size as the token graphic.
 */
export type FrozenIcePhase = 'frozen' | 'thaw' | 'shatter';

interface FrozenIceProps {
  phase: FrozenIcePhase;
  tokenType: TokenId;
  color: PlayerColor;
  customHex?: string;
  /** same size classes as the token graphic */
  className: string;
}

const SHARDS: [number, number, number][] = [
  [-14, -12, -30],
  [13, -14, 25],
  [-16, 6, -60],
  [15, 8, 55],
  [0, -18, 0],
];

export const FrozenIce: React.FC<FrozenIceProps> = ({ phase, tokenType, color, customHex, className }) => {
  const copy = (cls: string) => (
    <div className={`absolute inset-0 pointer-events-none ${cls}`}>
      <TokenPreviewSVG tokenType={tokenType} color={color} customHex={customHex} className={className} spinRing={false} />
    </div>
  );

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {phase !== 'shatter' && <span className={`frozen-frost ${phase === 'thaw' ? 'is-thaw' : ''}`} />}
      {copy(`frozen-ice-wash is-${phase}`)}
      {phase === 'frozen' && copy('frozen-ice-shine')}

      {phase !== 'shatter' && (
        <>
          <img src="/freeze_crystal.png" alt="" draggable={false} className={`frozen-crystal frozen-crystal-a ${phase === 'thaw' ? 'is-thaw' : ''}`} />
          <img src="/freeze_crystal.png" alt="" draggable={false} className={`frozen-crystal frozen-crystal-b ${phase === 'thaw' ? 'is-thaw' : ''}`} />
        </>
      )}

      {phase === 'thaw' && [0, 1, 2].map(i => (
        <span key={i} className="frozen-drop" style={{ ['--dx' as string]: `${(i - 1) * 7}px`, animationDelay: `${i * 70}ms` }} />
      ))}

      {phase === 'shatter' && SHARDS.map(([dx, dy, rot], i) => (
        <span
          key={i}
          className="frozen-shard"
          style={{ ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px`, ['--rot' as string]: `${rot}deg` }}
        />
      ))}
    </div>
  );
};
