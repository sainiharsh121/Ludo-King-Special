import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Crown, RotateCcw, LogOut } from 'lucide-react';
import { TokenId, PlayerColor } from '../types/ludo';
import { TokenPreviewSVG } from './TokenPreviewSVG';
import { soundEngine } from '../utils/soundEngine';
import { useBackHandler } from '../utils/nativeNavigation';

export interface SnakeResultRow {
  seat: number;
  name: string;
  hex: string;
  seatColor: PlayerColor;
  /** 1 = winner; null when the player left the match. */
  rank: number | null;
}

interface SnakeGameOverModalProps {
  isOpen: boolean;
  tokenId: TokenId;
  /** Finishers in order, then the players who left. */
  rows: SnakeResultRow[];
  onRematch: () => void;
  onExit: () => void;
}

const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];

/** Shown when the Snakes & Ladders match ends: the winner, the finishing order, Rematch and Exit. */
export const SnakeGameOverModal: React.FC<SnakeGameOverModalProps> = ({ isOpen, tokenId, rows, onRematch, onExit }) => {
  useBackHandler(isOpen, onExit);

  useEffect(() => {
    if (!isOpen) return;
    soundEngine.playCelebrationRocketSound();
    confetti({ particleCount: 110, spread: 80, origin: { y: 0.35 } });
  }, [isOpen]);

  if (!isOpen) return null;
  const winner = rows.find(r => r.rank === 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Game over"
      data-testid="snake-game-over"
    >
      <div className="w-full max-w-xs bg-slate-900 border border-amber-400/50 rounded-2xl shadow-2xl p-4 relative overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-20 bg-amber-400/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center">
          <Crown className="w-9 h-9 text-amber-300 drop-shadow" />
          <h3 className="mt-1 text-lg font-black text-white">{winner ? `${winner.name} wins!` : 'Game over'}</h3>
          <p className="text-[11px] text-slate-400">Snakes &amp; Ladders</p>

          <ul className="mt-3 w-full flex flex-col gap-1.5">
            {rows.map(r => (
              <li
                key={r.seat}
                className={`flex items-center gap-2.5 rounded-xl border px-2 py-1.5 ${r.rank === 1 ? 'border-amber-400/70 bg-amber-400/10' : 'border-slate-700 bg-slate-800/70'}`}
              >
                <div className="w-8 h-10 rounded-lg flex items-center justify-center border border-slate-600/70 bg-slate-800 flex-shrink-0">
                  <TokenPreviewSVG tokenType={tokenId} color={r.seatColor} customHex={r.hex} className="w-5 h-7" />
                </div>
                <span className="flex-1 min-w-0 truncate text-left text-sm font-bold text-white">{r.name}</span>
                <span className={`text-xs font-black ${r.rank === 1 ? 'text-amber-300' : 'text-slate-400'}`}>
                  {r.rank === null ? 'Left' : ORDINAL[r.rank] ?? `#${r.rank}`}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex w-full items-center gap-3">
            <button
              onClick={() => { soundEngine.playButtonClick(); onExit(); }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-200 font-bold text-sm border border-slate-700 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Exit
            </button>
            <button
              onClick={() => { soundEngine.playButtonClick(); onRematch(); }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-black text-sm shadow-md transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Rematch
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
