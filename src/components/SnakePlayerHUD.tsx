import React from 'react';
import { Trophy, Snowflake, LogOut } from 'lucide-react';
import { TokenId, PlayerColor } from '../types/ludo';
import { Dice3D } from './Dice3D';
import { TokenPreviewSVG } from './TokenPreviewSVG';

export type HudSlot = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

interface SnakePlayerHUDProps {
  name: string;
  hex: string;
  tokenId: TokenId;
  /** Only used by the token artwork as a fallback; the picked colour comes from `hex`. */
  seatColor: PlayerColor;
  slot: HudSlot;
  isActiveTurn: boolean;
  /** This player may roll right now (their turn, nothing is moving). */
  canRoll: boolean;
  diceValue: number;
  isRolling: boolean;
  onRoll: () => void;
  /** 0 = not on the board yet. */
  position: number;
  rank: number | null;
  left: boolean;
  frozen: boolean;
  needsOne: boolean;
}

/**
 * One player's corner card on the Snakes & Ladders game screen. Same look as the Ludo HUD (token box + dice box),
 * with the player's name and square above it.
 */
export const SnakePlayerHUD: React.FC<SnakePlayerHUDProps> = ({
  name, hex, tokenId, seatColor, slot, isActiveTurn, canRoll, diceValue, isRolling, onRoll, position, rank, left, frozen, needsOne,
}) => {
  const isRight = slot.includes('right');
  const showsDice = isActiveTurn && rank === null && !left;

  const status = left ? 'Left' : rank !== null ? `Rank ${rank}` : position === 0 ? (needsOne ? 'Needs a 1' : 'Start') : null;

  return (
    <div className={`relative w-full flex flex-col ${isRight ? 'items-end' : 'items-start'} ${left ? 'opacity-45' : ''}`} data-testid={`snake-hud-${slot}`}>
      {/* player name + where they are */}
      <div className={`flex flex-col max-w-full mb-0.5 px-1 ${isRight ? 'items-end text-right' : 'items-start text-left'}`}>
        <span className="max-w-[8.5rem] truncate text-[12px] font-black leading-tight text-ink drop-shadow-[0_1px_2px_var(--ui-text-shade)]">{name}</span>
        {/* fixed height: the line is empty most of the time, and a growing card would push the board around */}
        <span className="flex h-3 items-center gap-1 text-[9px] font-bold leading-none text-ink/70">
          {frozen && <Snowflake className="w-2.5 h-2.5 text-sky-300 light:text-sky-700" aria-label="Frozen" />}
          {status}
        </span>
      </div>

      <div className={`relative flex w-full ${isRight ? 'justify-end' : 'justify-start'}`}>
        <div
          onClick={() => {
            if (canRoll) onRoll();
          }}
          className={`relative inline-flex items-center gap-1.5 sm:gap-2 rounded-2xl p-1 sm:p-1.5 transition-all duration-300 border-[2.5px] shadow-lg select-none ${
            isActiveTurn && !left
              ? 'border-[var(--accent-gold)] ring-2 ring-[var(--accent-gold)]/50 shadow-[0_4px_16px_rgba(255,215,0,0.35)] scale-[1.02] z-20 cursor-pointer'
              : 'border-slate-500/60 opacity-90 z-10'
          } ${isRight ? 'flex-row-reverse' : 'flex-row'}`}
          style={{
            background: 'linear-gradient(180deg, var(--ui-hud-1) 0%, var(--ui-hud-2) 50%, var(--ui-hud-3) 100%)',
            boxShadow: 'var(--ui-hud-shadow)',
          }}
        >
          {/* token box */}
          <div className="relative flex-shrink-0">
            <div
              className="w-8 h-11 sm:w-9 sm:h-12 rounded-xl flex items-center justify-center border border-sky-300/40 shadow-inner relative overflow-hidden px-0.5"
              style={{ background: 'radial-gradient(circle at 40% 35%, var(--ui-tile-1) 0%, var(--ui-tile-2) 70%, var(--ui-cosmic-bg-3) 100%)' }}
            >
              <TokenPreviewSVG
                tokenType={tokenId}
                color={seatColor}
                customHex={hex}
                className="w-6 h-7 sm:w-7 sm:h-8"
                spinRing={isActiveTurn && rank === null && !left}
              />
              {rank !== null && (
                <div className="absolute top-0 right-0 px-1 rounded-bl-lg text-[10px] font-black flex items-center shadow-md" style={{ backgroundColor: 'var(--accent-gold)', color: 'var(--text-dark)' }}>
                  <Trophy className="w-2.5 h-2.5 mr-0.5" />#{rank}
                </div>
              )}
              {left && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60">
                  <LogOut className="w-4 h-4 text-rose-300" />
                </div>
              )}
            </div>
          </div>

          {/* dice box */}
          <div
            className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl border flex-shrink-0 flex items-center justify-center transition-all duration-200"
            style={{
              background: 'radial-gradient(circle at 35% 30%, var(--ui-dice-slot-bg) 0%, var(--ui-dice-slot-end) 100%)',
              borderColor: 'var(--ui-dice-slot-bord)',
              boxShadow: 'inset 0 1.5px 3px rgba(255,255,255,0.95), inset 0 -2px 4px rgba(0,0,0,0.1), 0 2px 6px rgba(0,0,0,0.25)',
            }}
          >
            {showsDice ? (
              <div className="relative flex items-center justify-center">
                <Dice3D value={diceValue} isRolling={isRolling} disabled={!canRoll} onRoll={onRoll} accentColor={hex} />
              </div>
            ) : rank !== null ? (
              <div className="flex flex-col items-center justify-center text-center">
                <Trophy className="w-5 h-5 drop-shadow" style={{ color: 'var(--accent-gold)' }} />
                <span className="text-[9px] font-black" style={{ color: 'var(--accent-gold)' }}>RANK {rank}</span>
              </div>
            ) : null}
          </div>

          {/* golden pointer at the active dice */}
          {isActiveTurn && rank === null && !left && (
            <div className={`absolute top-1/2 -translate-y-1/2 pointer-events-none z-30 ${isRight ? '-left-6 sm:-left-7 arrow-bounce-right' : '-right-6 sm:-right-7 arrow-bounce-left'}`}>
              <svg viewBox="0 0 28 24" className="w-6 h-6 sm:w-7 sm:h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                {isRight ? (
                  <polygon points="24,12 14,3 14,8 2,8 2,16 14,16 14,21" fill="var(--accent-gold)" stroke="var(--grid-line)" strokeWidth="2" strokeLinejoin="round" />
                ) : (
                  <polygon points="4,12 14,3 14,8 26,8 26,16 14,16 14,21" fill="var(--accent-gold)" stroke="var(--grid-line)" strokeWidth="2" strokeLinejoin="round" />
                )}
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
