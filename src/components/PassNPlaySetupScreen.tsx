import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BoardTheme, PassNPlaySubMode, TokenId } from '../types/ludo';
import { soundEngine } from '../utils/soundEngine';
import { TokenPreviewSVG } from './TokenPreviewSVG';
import { GLASS_BG, FOCUS_RING, GlassPanel, SectionHeader, IconButton, Modal, PrimaryButton, SetupShell, withClick } from './SetupUI';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CircleHelp,
  Users,
  Zap,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

interface PassNPlaySetupScreenProps {
  onBack: () => void;
  onNext: (subMode: PassNPlaySubMode, token: TokenId, theme: BoardTheme) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentTheme?: BoardTheme;
  onSelectTheme?: (theme: BoardTheme) => void;
}

/** Hammer, Top and Ninja read small at the picker size, so they are drawn larger in the token picker. */
const LARGE_PICKER_TOKENS: TokenId[] = ['hammer', 'top', 'ninja'];

const STORAGE_KEY_SUBMODE = 'ludo_pnp_submode';
const STORAGE_KEY_TOKEN = 'ludo_pnp_token';

const TOKENS: { id: TokenId; name: string }[] = [
  { id: 'pin', name: 'GPS Pin' },
  { id: 'disc', name: 'Star Disc' },
  { id: 'hammer', name: 'Thunder Hammer' },
  { id: 'top', name: 'Spinning Top' },
  { id: 'ninja', name: 'Cool Ninja' },
];

const MODES: { id: PassNPlaySubMode; title: string; blurb: string; badge: string }[] = [
  { id: 'CLASSIC', title: 'Classic', blurb: 'Standard Ludo. Bring all 4 tokens home to win.', badge: '2-4 players' },
  { id: 'TEAM_UP', title: 'Team Up', blurb: '2 vs 2 partners. Teammates help each other win.', badge: '4 players' },
  { id: 'QUICK', title: 'Quick', blurb: 'Fast blitz. First token home wins the match.', badge: '2-4 players' },
];

const THEMES: { id: BoardTheme; name: string; icon: string }[] = [
  { id: 'classic', name: 'Classic Ludo', icon: '👑' },
  { id: 'wood', name: 'Nature Forest', icon: '🦋' },
  { id: 'royal', name: 'Egypt Pharaoh', icon: '🏺' },
  { id: 'neon', name: 'Cyber Neon', icon: '💎' },
];

const isSubMode = (v: unknown): v is PassNPlaySubMode => MODES.some(m => m.id === v);
const isToken = (v: unknown): v is TokenId => TOKENS.some(t => t.id === v);

/* ------------------------------------------------------------------ */
/* Token option                                                        */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Game mode option                                                    */
/* ------------------------------------------------------------------ */

const ModeGlyph: React.FC<{ mode: PassNPlaySubMode }> = ({ mode }) => {
  if (mode === 'TEAM_UP') {
    return (
      <span className="flex items-center gap-0.5 text-[10px] font-black leading-none text-white">
        2<span className="text-[var(--ui-arcade-g1)]">v</span>2
      </span>
    );
  }
  if (mode === 'QUICK') return <Zap className="w-4.5 h-4.5 text-[var(--ui-arcade-g1)]" aria-hidden="true" />;
  return <Users className="w-4.5 h-4.5 text-white" aria-hidden="true" />;
};

const ModeOption: React.FC<{
  mode: (typeof MODES)[number];
  selected: boolean;
  onSelect: (id: PassNPlaySubMode) => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}> = ({ mode, selected, onSelect, buttonRef }) => (
  <button
    ref={buttonRef}
    type="button"
    role="radio"
    aria-checked={selected}
    tabIndex={selected ? 0 : -1}
    onClick={() => onSelect(mode.id)}
    className={`flex items-center gap-3 w-full max-w-[13.5rem] self-center h-10 px-2 rounded-xl border text-left transition duration-150 cursor-pointer active:scale-[0.99] ${FOCUS_RING} ${
      selected
        ? 'border-[var(--ui-arcade-g2)] bg-white/12 shadow-[0_0_14px_rgba(245,158,11,0.35)]'
        : 'border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30'
    }`}
  >
    <span
      className="flex items-center justify-center w-7 h-7 shrink-0 rounded-md border border-white/15"
      style={{ backgroundImage: 'linear-gradient(160deg, var(--ui-arcade-stage-1), var(--ui-arcade-stage-3))' }}
    >
      <ModeGlyph mode={mode.id} />
    </span>

    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-2">
        <span className="text-sm font-extrabold text-white">{mode.title}</span>
      </span>
    </span>

    <span
      className={`flex items-center justify-center w-5 h-5 shrink-0 rounded-full border-2 transition duration-150 ${
        selected
          ? 'border-[var(--ui-arcade-g2)] bg-[var(--ui-arcade-g2)] text-[var(--text-dark)]'
          : 'border-white/35'
      }`}
      aria-hidden="true"
    >
      {selected && <Check className="w-3 h-3 stroke-[3.5]" />}
    </span>
  </button>
);

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export const PassNPlaySetupScreen: React.FC<PassNPlaySetupScreenProps> = ({
  onBack,
  onNext,
  soundEnabled,
  onToggleSound,
  currentTheme = 'classic',
  onSelectTheme,
}) => {
  const [selectedSubMode, setSelectedSubMode] = useState<PassNPlaySubMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUBMODE);
      if (isSubMode(saved)) return saved;
    } catch {}
    return 'TEAM_UP';
  });

  const [selectedToken, setSelectedToken] = useState<TokenId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TOKEN);
      if (isToken(saved)) return saved;
    } catch {}
    return 'pin';
  });

  const [showHelp, setShowHelp] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const modeRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBMODE, selectedSubMode);
    } catch {}
  }, [selectedSubMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TOKEN, selectedToken);
    } catch {}
  }, [selectedToken]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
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

  const closeHelp = useCallback(() => setShowHelp(false), []);
  const closeThemes = useCallback(() => setShowThemes(false), []);

  const selectToken = (id: TokenId) => {
    soundEngine.playButtonClick();
    setSelectedToken(id);
  };

  const stepToken = (dir: 1 | -1) => {
    const idx = TOKENS.findIndex(t => t.id === selectedToken);
    const next = (idx + dir + TOKENS.length) % TOKENS.length;
    selectToken(TOKENS[next].id);
    tokenRefs.current[next]?.focus();
  };

  const selectMode = (id: PassNPlaySubMode) => {
    soundEngine.playButtonClick();
    setSelectedSubMode(id);
  };

  const stepMode = (dir: 1 | -1) => {
    const idx = MODES.findIndex(m => m.id === selectedSubMode);
    const next = (idx + dir + MODES.length) % MODES.length;
    selectMode(MODES[next].id);
    modeRefs.current[next]?.focus();
  };

  const theme = THEMES.find(t => t.id === currentTheme) ?? THEMES[0];
  const token = TOKENS.find(t => t.id === selectedToken) ?? TOKENS[0];

  return (
    <SetupShell
      title="Pass N Play"
      onBack={onBack}
      backLabel="Back to lobby"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      footer={
        <PrimaryButton
          onClick={withClick(() => onNext(selectedSubMode, selectedToken, currentTheme))}
          className="mx-auto w-full max-w-[14rem]"
        >
          Next
          <ChevronRight className="w-4 h-4 stroke-[3]" aria-hidden="true" />
        </PrimaryButton>
      }
      overlays={
        <>
        {/* Toast */}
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

        {/* ============================ MODALS ============================ */}
        {showHelp && (
          <Modal title="Game modes guide" onClose={closeHelp}>
            <ul className="flex flex-col gap-2">
              {MODES.map(m => (
                <li key={m.id} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span className="block text-[13px] font-extrabold text-[var(--ui-arcade-g1)]">{m.title}</span>
                  <span className="block text-xs leading-snug text-white/75">{m.blurb}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={click(closeHelp)}
              className={`mt-3 w-full h-10 rounded-full bg-[var(--ui-arcade-g2)] text-xs font-black uppercase tracking-wider text-[var(--text-dark)] hover:brightness-110 active:scale-95 transition cursor-pointer ${FOCUS_RING}`}
            >
              Got it
            </button>
          </Modal>
        )}

        {showThemes && (
          <Modal title="Board theme" onClose={closeThemes}>
            <div role="radiogroup" aria-label="Board theme" className="grid grid-cols-2 gap-2">
              {THEMES.map(t => {
                const active = t.id === currentTheme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={click(() => {
                      onSelectTheme?.(t.id);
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
      {/* ---- Board theme (compact trigger) ---- */}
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

      {/* ---- Select token ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="token-heading" title="Select token" hint={token.name} />

        <div className="flex items-center gap-1.5">
          <IconButton label="Previous token" onClick={() => stepToken(-1)} className="!w-8 !h-8">
            <ChevronLeft className="w-4.5 h-4.5" />
          </IconButton>

          <div
            role="radiogroup"
            aria-labelledby="token-heading"
            className="flex flex-1 items-center justify-center gap-1.5 min-w-0"
            onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stepToken(1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stepToken(-1); }
            }}
          >
            {TOKENS.map((t, i) => (
              <TokenOption
                key={t.id}
                token={t}
                selected={t.id === selectedToken}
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

      {/* ---- Select game ---- */}
      <GlassPanel className="p-3">
        <SectionHeader
          id="mode-heading"
          title="Select game"
          hint="Choose how you want to play"
          action={
            <IconButton label="Game modes guide" onClick={click(() => setShowHelp(true))} className="!w-8 !h-8">
              <CircleHelp className="w-4 h-4" />
            </IconButton>
          }
        />

        <div
          role="radiogroup"
          aria-labelledby="mode-heading"
          className="flex flex-col gap-2"
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stepMode(1); }
            if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stepMode(-1); }
          }}
        >
          {MODES.map((m, i) => (
            <ModeOption
              key={m.id}
              mode={m}
              selected={m.id === selectedSubMode}
              onSelect={selectMode}
              buttonRef={el => { modeRefs.current[i] = el; }}
            />
          ))}
        </div>
      </GlassPanel>
    </SetupShell>
  );
};
