import React, { useEffect, useState } from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import { Player } from '../types/ludo';
import { TokenPreviewSVG, NINE_TOKEN_COLORS, normalizeTokenHex } from './TokenPreviewSVG';
import { useBackHandler } from '../utils/nativeNavigation';

interface ExitPlayerModalProps {
  isOpen: boolean;
  /** Players that can still be removed (active and not finished) */
  players: Player[];
  /** A dice roll / token move is in flight: removal is paused until it settles */
  isBusy: boolean;
  /** True when removing one more player ends the match */
  endsMatchIfRemoved: (playerId: string) => boolean;
  onConfirm: (playerId: string) => void;
  onClose: () => void;
}

const DEFAULT_SEAT_VAR: Record<Player['color'], string> = {
  RED: 'var(--seat-red)',
  GREEN: 'var(--seat-green)',
  YELLOW: 'var(--accent-yellow)',
  BLUE: 'var(--seat-blue)',
};

const FALLBACK_COLOR_NAME: Record<Player['color'], string> = {
  RED: 'Red',
  GREEN: 'Green',
  YELLOW: 'Yellow',
  BLUE: 'Blue',
};

/** Human readable token color of a player (palette name when known, seat color otherwise). */
export const getPlayerColorName = (player: Player): string => {
  if (player.tokenColorHex) {
    const match = NINE_TOKEN_COLORS.find(c => c.hex.toLowerCase() === normalizeTokenHex(player.tokenColorHex!));
    if (match) return match.name;
  }
  return FALLBACK_COLOR_NAME[player.color];
};

/**
 * "Exit Player" flow:
 *   step 1 'select'  -> pick the player (name + token color); Back closes the flow
 *   step 2 'confirm' -> Confirm removes the player's tokens from the board; Back returns to step 1
 */
export const ExitPlayerModal: React.FC<ExitPlayerModalProps> = ({
  isOpen,
  players,
  isBusy,
  endsMatchIfRemoved,
  onConfirm,
  onClose,
}) => {
  useBackHandler(isOpen, onClose);
  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Every time the flow is (re)opened it starts from step 1
  useEffect(() => {
    if (isOpen) {
      setStep('select');
      setSelectedId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const selected = players.find(p => p.id === selectedId) || null;

  const handleBack = () => {
    if (step === 'confirm') {
      setStep('select');
      setSelectedId(null);
    } else {
      onClose();
    }
  };

  const renderPlayerBadge = (player: Player, size: 'sm' | 'lg') => {
    const hex = player.tokenColorHex || DEFAULT_SEAT_VAR[player.color];
    return (
      <div
        className={`${size === 'lg' ? 'w-14 h-16' : 'w-9 h-11'} rounded-xl flex items-center justify-center border border-slate-600/70 bg-slate-800 flex-shrink-0`}
      >
        <TokenPreviewSVG
          tokenType={player.tokenId || 'pin'}
          color={player.color}
          customHex={hex}
          className={size === 'lg' ? 'w-10 h-12' : 'w-6 h-8'}
        />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Exit player"
      data-testid="exit-player-modal"
    >
      <div className="w-full max-w-xs bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-4 relative overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />

        {step === 'select' ? (
          <div className="relative z-10">
            <h3 className="text-base font-bold text-white text-center">Exit Player</h3>
            <p className="text-[11px] text-slate-400 text-center mt-0.5 mb-3">
              Select the player who wants to leave the match
            </p>

            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
              {players.map(player => (
                <button
                  key={player.id}
                  onClick={() => {
                    setSelectedId(player.id);
                    setStep('confirm');
                  }}
                  className="w-full flex items-center gap-3 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 transition cursor-pointer text-left"
                >
                  {renderPlayerBadge(player, 'sm')}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">{player.name}</div>
                    <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full border border-white/40"
                        style={{ background: player.tokenColorHex || DEFAULT_SEAT_VAR[player.color] }}
                      />
                      {getPlayerColorName(player)} token
                      {player.team ? ` · Team ${player.team === 'TEAM_A' ? 'A' : 'B'}` : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={handleBack}
              className="mt-3 w-full flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-200 font-bold text-sm border border-slate-700 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          </div>
        ) : (
          selected && (
            <div className="relative z-10 text-center">
              <h3 className="text-base font-bold text-white">Remove this player?</h3>

              <div className="flex flex-col items-center gap-2 my-3">
                {renderPlayerBadge(selected, 'lg')}
                <div className="text-sm font-black text-white">{selected.name}</div>
                <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <span
                    className="inline-block w-3 h-3 rounded-full border border-white/40"
                    style={{ background: selected.tokenColorHex || DEFAULT_SEAT_VAR[selected.color] }}
                  />
                  {getPlayerColorName(selected)} token
                </div>
              </div>

              <p className="text-[11px] text-slate-400 mb-1">
                All of their tokens will be removed from the board.
              </p>
              {endsMatchIfRemoved(selected.id) && (
                <p className="text-[11px] font-bold text-amber-300 mb-1">
                  This will end the match.
                </p>
              )}
              {isBusy && (
                <p className="text-[11px] font-bold text-sky-300 mb-1">
                  Wait for the current move to finish…
                </p>
              )}

              <div className="flex items-center gap-3 mt-3">
                <button
                  onClick={handleBack}
                  className="flex-1 flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-200 font-bold text-sm border border-slate-700 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  onClick={() => onConfirm(selected.id)}
                  disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm shadow-md transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Confirm
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
