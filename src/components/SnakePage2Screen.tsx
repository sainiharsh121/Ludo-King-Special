import React, { useState, useEffect } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { GlassPanel, SectionHeader, PrimaryButton, SetupShell, FOCUS_RING, withClick } from './SetupUI';
import { SnakeBoardView } from './SnakeBoardView';
import { SnakeBoardId } from '../snake/types';
import { SNAKE_BOARDS, getBoard, loadSnakeBoardId, saveSnakeBoardId } from '../snake/boards';
import { Check, Play } from 'lucide-react';

interface SnakePage2ScreenProps {
  onBack: () => void;
  /** Start the match on the chosen board. */
  onStart: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

/** One short line under each board card. */
const BOARD_TAGS: Record<SnakeBoardId, string> = {
  moving: 'Moving snakes · Powers',
  classic: 'Fixed · No powers',
  pit: '12 snakes · Powers',
};

export const SnakePage2Screen: React.FC<SnakePage2ScreenProps> = ({ onBack, onStart, soundEnabled, onToggleSound }) => {
  const [boardId, setBoardId] = useState<SnakeBoardId>(() => loadSnakeBoardId());

  useEffect(() => {
    saveSnakeBoardId(boardId);
  }, [boardId]);

  const selectBoard = (id: SnakeBoardId) => {
    soundEngine.playButtonClick();
    setBoardId(id);
  };

  const board = getBoard(boardId);

  return (
    <SetupShell
      title="Choose Board"
      onBack={onBack}
      backLabel="Back to players"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      footer={
        <div className="flex justify-center">
          <PrimaryButton onClick={withClick(() => { saveSnakeBoardId(boardId); onStart(); })} className="!h-10 px-8 !text-xs">
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Start
          </PrimaryButton>
        </div>
      }
    >
      {/* ---- the selected board, large ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="snake-board-heading" title={board.name} hint={board.blurb} />
        <SnakeBoardView layout={board} showNumbers className="rounded-xl" label={`${board.name} board preview`} />
      </GlassPanel>

      {/* ---- pick a board ---- */}
      <div role="radiogroup" aria-label="Board" className="grid grid-cols-3 gap-2">
        {SNAKE_BOARDS.map(b => {
          const selected = b.id === boardId;
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={b.name}
              onClick={() => selectBoard(b.id)}
              className={`relative flex flex-col items-center gap-1 p-1.5 rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
                selected
                  ? 'border-[var(--ui-arcade-g2)] bg-white/15 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                  : 'border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30'
              }`}
            >
              <SnakeBoardView layout={b} className={`rounded-md ${selected ? '' : 'opacity-80'}`} label={`${b.name} thumbnail`} />
              <span className="text-[11px] font-extrabold leading-tight text-center text-white">{b.name}</span>
              <span className="text-[9px] leading-tight text-center text-white/60">{BOARD_TAGS[b.id]}</span>
              {selected && (
                <span
                  className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-[var(--ui-arcade-g2)] text-[var(--text-dark)]"
                  aria-hidden="true"
                >
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </SetupShell>
  );
};
