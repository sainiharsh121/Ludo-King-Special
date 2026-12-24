import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BoardTheme, TokenId } from '../types/ludo';
import { soundEngine } from '../utils/soundEngine';
import { useBackHandler } from '../utils/nativeNavigation';
import { TokenPreviewSVG, NINE_TOKEN_COLORS } from './TokenPreviewSVG';
import {
  GLASS_BG, FOCUS_RING, GlassPanel, SectionHeader, IconButton, Segmented, Modal, PrimaryButton, SetupShell, withClick,
} from './SetupUI';
import {
  SNAKE_TOKENS, SNAKE_THEMES, SnakePlayerCount, MAX_NAME_LENGTH,
  loadSnakeSetup, saveSnakeSetup, resizeHexes, pickColor, isSetupComplete,
  shuffleHexes, swapFirstTwo, setName,
} from '../utils/snakeSetup';
import { AlertCircle, ArrowRightLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Dices, Play } from 'lucide-react';

interface SnakePage1ScreenProps {
  onBack: () => void;
  /** Play was pressed with a complete setup: go on to the board page. */
  onPlay: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentTheme: BoardTheme;
  onSelectTheme: (theme: BoardTheme) => void;
}

/** Hammer, Top and Ninja read small at the picker size, so they are drawn larger in the token picker. */
const LARGE_PICKER_TOKENS: TokenId[] = ['hammer', 'top', 'ninja'];

const TokenOption: React.FC<{
  token: { id: TokenId; name: string };
  selected: boolean;
  onSelect: (id: TokenId) => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}> = ({ token, selected, onSelect, buttonRef }) => (
  <button
    ref={buttonRef}
    type="button"
    role="radio"
    aria-checked={selected}
    aria-label={token.name}
    title={token.name}
    tabIndex={selected ? 0 : -1}
    onClick={() => onSelect(token.id)}
    className={`relative flex items-center justify-center aspect-square min-w-0 flex-1 max-w-[3.75rem] rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
      selected
        ? 'border-[var(--ui-arcade-g2)] bg-white/15 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
        : 'border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30'
    }`}
  >
    <TokenPreviewSVG
      color="BLUE"
      tokenType={token.id}
      className={`${LARGE_PICKER_TOKENS.includes(token.id) ? 'w-11 h-12' : 'w-8 h-9'} transition-transform duration-150 ${selected ? 'scale-110' : 'opacity-80'}`}
    />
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

export const SnakePage1Screen: React.FC<SnakePage1ScreenProps> = ({
  onBack,
  onPlay,
  soundEnabled,
  onToggleSound,
  currentTheme,
  onSelectTheme,
}) => {
  const [setup] = useState(() => loadSnakeSetup());
  const [token, setToken] = useState<TokenId>(setup.token);
  const [playerCount, setPlayerCount] = useState<SnakePlayerCount>(setup.playerCount);
  const [hexes, setHexes] = useState<string[]>(setup.hexes);
  const [names, setNames] = useState<string[]>(setup.names);
  const [activeSlot, setActiveSlot] = useState(0);
  const [shuffling, setShuffling] = useState(false);
  const shuffleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showThemes, setShowThemes] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    saveSnakeSetup({ token, playerCount, hexes, names });
  }, [token, playerCount, hexes, names]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (shuffleTimer.current) clearTimeout(shuffleTimer.current);
  }, []);

  const showToast = (msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  };

  const click = (action: () => void) => () => {
    soundEngine.playButtonClick();
    action();
  };

  const closeThemes = useCallback(() => setShowThemes(false), []);
  useBackHandler(showThemes, closeThemes);

  const selectToken = (id: TokenId) => {
    soundEngine.playButtonClick();
    setToken(id);
  };

  const stepToken = (dir: 1 | -1) => {
    const idx = SNAKE_TOKENS.findIndex(t => t.id === token);
    const next = (idx + dir + SNAKE_TOKENS.length) % SNAKE_TOKENS.length;
    selectToken(SNAKE_TOKENS[next].id);
    tokenRefs.current[next]?.focus();
  };

  const selectPlayerCount = (count: SnakePlayerCount) => {
    soundEngine.playButtonClick();
    setPlayerCount(count);
    setHexes(prev => resizeHexes(prev, count));
    setActiveSlot(prev => Math.min(prev, count - 1));
  };

  const selectColor = (hex: string) => {
    soundEngine.playButtonClick();
    const result = pickColor(hexes, hex, playerCount, activeSlot);
    setHexes(result.hexes);
    setActiveSlot(result.activeSlot);
  };

  /** Dice: give every player a new random, distinct colour. */
  const shuffleColors = () => {
    soundEngine.playDiceRollSound();
    setHexes(shuffleHexes(playerCount));
    setShuffling(true);
    if (shuffleTimer.current) clearTimeout(shuffleTimer.current);
    shuffleTimer.current = setTimeout(() => setShuffling(false), 700);
  };

  /** Two players only: swap Player 1 and Player 2 colours. */
  const swapColors = () => {
    soundEngine.playButtonClick();
    setHexes(prev => swapFirstTwo(prev));
  };

  const play = () => {
    saveSnakeSetup({ token, playerCount, hexes, names });
    onPlay();
  };

  const theme = SNAKE_THEMES.find(t => t.id === currentTheme) ?? SNAKE_THEMES[0];
  const tokenInfo = SNAKE_TOKENS.find(t => t.id === token) ?? SNAKE_TOKENS[0];
  const complete = isSetupComplete(hexes, playerCount);
  const missing = playerCount - hexes.length;

  return (
    <SetupShell
      title="Snakes & Ladders"
      onBack={onBack}
      backLabel="Back to lobby"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      footer={
        <div className="flex justify-center">
          <PrimaryButton onClick={withClick(play)} disabled={!isSetupComplete(hexes, playerCount)} className="!h-10 px-8 !text-xs">
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Play
          </PrimaryButton>
        </div>
      }
      overlays={
        <>
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="absolute bottom-20 inset-x-3 z-40 flex justify-center pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-150"
            >
              <div className="px-3.5 py-1.5 rounded-full border border-[var(--ui-arcade-g2)]/70 bg-slate-950/90 text-xs font-bold text-[var(--ui-arcade-g1)] shadow-xl backdrop-blur-md">
                {toast}
              </div>
            </div>
          )}

          {showThemes && (
            <Modal title="Board theme" onClose={closeThemes}>
              <div role="radiogroup" aria-label="Board theme" className="grid grid-cols-2 gap-2">
                {SNAKE_THEMES.map(t => {
                  const active = t.id === currentTheme;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={click(() => {
                        onSelectTheme(t.id);
                        setShowThemes(false);
                        showToast(`Theme: ${t.name}`);
                      })}
                      className={`relative flex flex-col items-center gap-1 py-3 rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
                        active
                          ? 'border-[var(--ui-arcade-g2)] bg-white/15 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                          : 'border-white/15 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-2xl leading-none" aria-hidden="true">{t.icon}</span>
                      <span className="text-xs font-bold">{t.name}</span>
                      {active && (
                        <span className="absolute top-1.5 right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-[var(--ui-arcade-g2)] text-[var(--text-dark)]" aria-hidden="true">
                          <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Modal>
          )}
        </>
      }
    >
      {/* ---- theme (compact trigger, opens the theme list) ---- */}
      <button
        type="button"
        onClick={click(() => setShowThemes(true))}
        aria-haspopup="dialog"
        className={`flex items-center gap-2.5 w-full h-11 px-3 rounded-xl border border-white/15 backdrop-blur-md hover:bg-white/10 active:scale-[0.99] transition duration-150 cursor-pointer ${FOCUS_RING}`}
        style={{ backgroundColor: GLASS_BG }}
      >
        <span className="text-lg leading-none" aria-hidden="true">{theme.icon}</span>
        <span className="flex-1 text-left min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-white/60 leading-none">Board theme</span>
          <span className="block text-[13px] font-extrabold truncate">{theme.name}</span>
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--ui-arcade-g1)]" aria-hidden="true" />
      </button>

      {/* ---- token style ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="snake-token-heading" title="Select token" hint={tokenInfo.name} />
        <div className="flex items-center gap-1.5">
          <IconButton label="Previous token" onClick={() => stepToken(-1)} className="!w-8 !h-8">
            <ChevronLeft className="w-4.5 h-4.5" />
          </IconButton>

          <div
            role="radiogroup"
            aria-labelledby="snake-token-heading"
            className="flex flex-1 items-center justify-center gap-1.5 min-w-0"
            onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stepToken(1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stepToken(-1); }
            }}
          >
            {SNAKE_TOKENS.map((t, i) => (
              <TokenOption
                key={t.id}
                token={t}
                selected={t.id === token}
                onSelect={selectToken}
                buttonRef={el => { tokenRefs.current[i] = el; }}
              />
            ))}
          </div>

          <IconButton label="Next token" onClick={() => stepToken(1)} className="!w-8 !h-8">
            <ChevronRight className="w-4.5 h-4.5" />
          </IconButton>
        </div>
      </GlassPanel>

      {/* ---- number of players ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="snake-count-heading" title="Players" hint="How many are playing?" />
        <Segmented
          label="Number of players"
          options={[2, 3, 4]}
          value={playerCount}
          onChange={n => selectPlayerCount(n as SnakePlayerCount)}
          render={n => `${n}P`}
        />
      </GlassPanel>

      {/* ---- colour grid ---- */}
      <GlassPanel className="p-3">
        <SectionHeader
          id="snake-colors-heading"
          title="Token colours"
          hint={`Choose ${playerCount} - editing Player ${activeSlot + 1}`}
          action={
            <div className="flex items-center gap-1.5">
              {playerCount === 2 && hexes.length === 2 && (
                <IconButton label="Swap Player 1 and Player 2 colours" onClick={swapColors} className="!w-8 !h-8">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                </IconButton>
              )}
              <IconButton label="Pick random colours" onClick={shuffleColors} className="!w-8 !h-8">
                <Dices className={`w-4 h-4 ${shuffling ? 'animate-spin' : ''}`} />
              </IconButton>
            </div>
          }
        />

        <div className="grid grid-cols-3 gap-1.5" role="group" aria-labelledby="snake-colors-heading">
          {NINE_TOKEN_COLORS.map(opt => {
            const assignedIndex = hexes.indexOf(opt.hex);
            const isSelected = assignedIndex !== -1;
            const isTargetSlot = isSelected && assignedIndex === activeSlot;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectColor(opt.hex)}
                aria-pressed={isSelected}
                aria-label={`${opt.name}${isSelected ? `, Player ${assignedIndex + 1}` : ''}`}
                className={`relative flex flex-col items-center justify-center gap-0.5 h-[3.9rem] rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
                  isSelected ? 'bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30'
                } ${isTargetSlot ? 'ring-2 ring-[var(--ui-arcade-g1)]' : ''}`}
                style={isSelected ? { borderColor: opt.hex } : undefined}
              >
                <TokenPreviewSVG
                  customHex={opt.hex}
                  tokenType={token}
                  className={`w-6 h-8 transition-opacity ${isSelected ? '' : 'opacity-80'}`}
                />
                <span className={`text-[10px] font-bold leading-none ${isSelected ? 'text-white' : 'text-white/70'}`}>
                  {opt.name}
                </span>
                {isSelected && (
                  <span
                    className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[var(--ui-arcade-g2)] text-[9px] font-black leading-none text-[var(--text-dark)]"
                    aria-hidden="true"
                  >
                    P{assignedIndex + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p
          role="status"
          className={`mt-2.5 flex items-center gap-1.5 text-[11px] font-bold ${
            complete ? 'text-emerald-300' : 'text-[var(--ui-arcade-g1)]'
          }`}
        >
          {complete ? (
            <><Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" /> All {playerCount} colours chosen</>
          ) : (
            <><AlertCircle className="w-3.5 h-3.5" aria-hidden="true" /> Pick {missing} more {missing === 1 ? 'colour' : 'colours'} to play</>
          )}
        </p>
      </GlassPanel>

      {/* ---- player names ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="snake-names-heading" title="Names" hint="Change each player's name" />
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: playerCount }).map((_, idx) => {
            const assignedHex = hexes[idx];
            const colorOption = NINE_TOKEN_COLORS.find(c => c.hex === assignedHex);
            const isTargetSlot = activeSlot === idx;

            return (
              <div
                key={idx}
                onClick={() => setActiveSlot(idx)}
                className={`flex items-center gap-2 p-1.5 rounded-xl border transition duration-150 cursor-pointer ${
                  isTargetSlot ? 'border-[var(--ui-arcade-g2)] bg-white/10' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span
                  className="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg border bg-slate-950/50"
                  style={{ borderColor: colorOption ? colorOption.hex : undefined }}
                  title={colorOption ? `${colorOption.name} token` : 'No colour chosen'}
                >
                  {assignedHex ? (
                    <TokenPreviewSVG customHex={assignedHex} tokenType={token} className="w-6 h-8" />
                  ) : (
                    <span className="text-xs font-black text-white/50" aria-hidden="true">+</span>
                  )}
                </span>

                <input
                  type="text"
                  value={names[idx] ?? ''}
                  onChange={e => setNames(prev => setName(prev, idx, e.target.value))}
                  onFocus={() => setActiveSlot(idx)}
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="off"
                  aria-label={`Player ${idx + 1} name`}
                  placeholder={`Player ${idx + 1}`}
                  className={`flex-1 min-w-0 h-10 px-2.5 rounded-lg border border-white/15 bg-slate-950/50 text-[13px] font-bold text-white placeholder:text-white/40 focus:border-[var(--ui-arcade-g2)] ${FOCUS_RING}`}
                />
              </div>
            );
          })}
        </div>
      </GlassPanel>
    </SetupShell>
  );
};
