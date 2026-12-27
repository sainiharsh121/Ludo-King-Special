import React from 'react';
import { CoinIcon } from './CoinIcon';
import { formatCoins } from '../utils/coins';
import { useBackHandler } from '../utils/nativeNavigation';

interface LevelUpModalProps {
  open: boolean;
  level: number;
  /** Coins added for this level-up (0 when the level pays nothing). */
  coins: number;
  onClose: () => void;
}

/** Small card shown when the owner reaches a new level; shows the coin reward when there is one. */
export const LevelUpModal: React.FC<LevelUpModalProps> = ({ open, level, coins, onClose }) => {
  useBackHandler(open, onClose);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-up-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[18rem] flex flex-col items-center gap-3 px-5 pt-5 pb-4 rounded-3xl border border-white/20 shadow-[0_12px_40px_rgba(0,0,0,0.45)] text-center animate-in zoom-in-95 duration-200"
        style={{ backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-stage-2), var(--ui-arcade-stage-3))' }}
        onClick={e => e.stopPropagation()}
      >
        <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-white/60">Level up</span>
        <span
          className="flex items-center justify-center w-20 h-20 rounded-full p-[3px] shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
          style={{ backgroundImage: 'linear-gradient(145deg, var(--ui-arcade-g1), var(--ui-arcade-g2) 55%, var(--ui-arcade-g4))' }}
        >
          <span className="flex items-center justify-center w-full h-full rounded-full bg-[var(--ui-arcade-stage-3)] text-3xl font-black text-[var(--ui-arcade-g1)]">
            {level}
          </span>
        </span>
        <h2 id="level-up-title" className="text-lg font-black text-white">You reached level {level}</h2>
        {coins > 0 && (
          <p className="flex items-center gap-1.5 px-3 h-9 rounded-full border border-amber-300/60 bg-white/10 text-sm font-black text-[var(--ui-arcade-g1)]">
            <CoinIcon className="w-6 h-6" />+{formatCoins(coins)} coins
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-1 h-10 px-8 rounded-full font-black text-sm text-[var(--ui-arcade-shadow)] cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-g1), var(--ui-arcade-g2))' }}
        >
          Continue
        </button>
      </div>
    </div>
  );
};
