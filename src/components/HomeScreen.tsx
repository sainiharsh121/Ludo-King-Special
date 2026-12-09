import React, { useState, useEffect, useRef } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { formatCoins } from '../utils/coins';
import { AdminProfile, loadAdminProfile } from '../utils/customSettings';
import { Volume2, VolumeX, Sparkles, X, House } from 'lucide-react';

interface HomeScreenProps {
  onStartPassNPlay: () => void;
  onStartSnakesLadders: () => void;
  onStartVsComputer: () => void;
  onOpenSettings: () => void;
  /** true while the Settings window is open; the profile is re-read when it closes */
  settingsOpen: boolean;
  coins: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onShowSplash?: () => void;
}

/** Card pictures (public/). Swap the files to change the look of a card. */
const PASS_N_PLAY_IMAGE = '/card_pass_n_play.png';
const SNAKES_LADDERS_IMAGE = '/card_snakes_ladders.png';
const VS_COMPUTER_IMAGE = '/card_vs_computer.png';

/** Round gold-ringed profile badge: the player's photo, or their emoji avatar. */
const ProfileBadge: React.FC<{ profile: AdminProfile }> = ({ profile }) => (
  <span
    className="relative flex items-center justify-center w-11 h-11 shrink-0 rounded-full p-[3px] shadow-[0_3px_8px_rgba(0,0,0,0.55)]"
    style={{ backgroundImage: 'linear-gradient(145deg, var(--ui-arcade-g1), var(--ui-arcade-g2) 55%, var(--ui-arcade-g4))' }}
  >
    <span
      className="flex items-center justify-center w-full h-full rounded-full overflow-hidden text-[22px] leading-none"
      style={{ backgroundImage: 'linear-gradient(160deg, var(--ui-arcade-stage-1), var(--ui-arcade-stage-3))' }}
    >
      {profile.photo ? (
        <img src={profile.photo} alt="" draggable={false} className="w-full h-full object-cover" />
      ) : (
        <span aria-hidden="true">{profile.avatar}</span>
      )}
    </span>
  </span>
);

/** Gold coin drawn in SVG (no image file needed). */
const CoinIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14.5" fill="var(--ui-arcade-g3)" stroke="var(--ui-arcade-g4)" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="11" fill="var(--ui-arcade-g2)" />
    <circle cx="16" cy="16" r="11" fill="none" stroke="var(--ui-arcade-g1)" strokeWidth="1.5" />
    <path d="M16 9.5l2 4.2 4.6.6-3.4 3.1.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.4-3.1 4.6-.6z" fill="var(--ui-arcade-g1)" />
  </svg>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartPassNPlay,
  onStartSnakesLadders,
  onStartVsComputer,
  onOpenSettings,
  settingsOpen,
  coins,
  soundEnabled,
  onToggleSound,
  onShowSplash,
}) => {
  const [profile, setProfile] = useState<AdminProfile>(() => loadAdminProfile());
  useEffect(() => {
    if (!settingsOpen) setProfile(loadAdminProfile());
  }, [settingsOpen]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearToastTimer = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
  };

  const showToast = (message: string) => {
    clearToastTimer();
    setToastMessage(message);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 3200);
  };

  // WCAG 1.4.13: Escape dismisses the toast
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && toastMessage) {
        setToastMessage(null);
        clearToastTimer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearToastTimer();
    };
  }, [toastMessage]);

  const click = (action: () => void) => () => {
    soundEngine.playButtonClick();
    action();
  };

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden flex flex-col font-['Nunito',sans-serif] bg-[var(--ui-lobby-bg)] animate-in fade-in duration-500"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Background: dark Ludo-board pattern */}
      <img
        src="/app_bg.jpg"
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
      />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-950/70 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none" />

      {/* ============================ HEADER ============================ */}
      <header className="relative z-20 flex items-center gap-2 px-3 pt-3">
        {/* Profile (opens Settings, where the name / picture are changed) */}
        <button
          type="button"
          onClick={click(onOpenSettings)}
          className="flex items-center gap-2 min-w-0 pr-3 rounded-full cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ backgroundColor: 'rgba(7, 18, 45, 0.72)' }}
          title="Profile"
          aria-label={`Profile: ${profile.name}`}
        >
          <ProfileBadge profile={profile} />
          <span className="truncate text-[13px] font-extrabold text-[var(--text-light)]">{profile.name}</span>
        </button>

        <div className="flex-1" />

        {/* Coins */}
        <div
          className="flex items-center gap-1.5 h-9 pl-1.5 pr-3.5 rounded-full border-2 border-[var(--ui-arcade-g2)]"
          style={{ backgroundColor: 'rgba(7, 18, 45, 0.82)' }}
          role="status"
          aria-label={`Coins: ${formatCoins(coins)}`}
        >
          <CoinIcon className="w-6 h-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
          <span className="min-w-[2ch] text-right text-sm font-black tabular-nums text-[var(--text-light)]">
            {formatCoins(coins)}
          </span>
        </div>

        <button
          type="button"
          onClick={click(onToggleSound)}
          className="p-2 rounded-full border border-slate-600/80 text-amber-300 hover:text-white transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ backgroundColor: 'rgba(7, 18, 45, 0.82)' }}
          title="Toggle Sound"
          aria-label="Toggle Sound"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
        </button>

        {onShowSplash && (
          <button
            type="button"
            onClick={click(onShowSplash)}
            className="p-2 rounded-full border border-amber-400/60 text-amber-300 hover:text-white transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
            style={{ backgroundColor: 'rgba(7, 18, 45, 0.82)' }}
            title="Preview Page 1 (Splash Screen)"
            aria-label="Preview Page 1"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        )}
      </header>

      {/* ============================ LOGO + MODES (centred on the screen) ============================ */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-7 px-4">
        <img
          src="/ludo_sticker_cutout.png"
          alt="Ludo"
          draggable={false}
          className="w-[62%] max-h-[26%] object-contain select-none pointer-events-none drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
          style={{ aspectRatio: '1100 / 736' }}
        />

        {/* 2 x 2 matrix of small icon tiles: row 1 = Pass N Play + Snakes & Ladders, row 2 = Vs Computer */}
        <main className="relative z-20 grid grid-cols-2 gap-x-6 gap-y-4 w-[52%] max-w-[13rem]">
          {/* PASS N PLAY */}
          <button
            type="button"
            onClick={click(onStartPassNPlay)}
            className="relative flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
            aria-label="Play Pass and Play"
          >
            <img
              src={PASS_N_PLAY_IMAGE}
              alt=""
              draggable={false}
              className="w-full aspect-square rounded-[22%] select-none golden-pulse-glow drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]"
            />
            <span className="text-[11px] leading-tight font-black tracking-wide text-[var(--text-light)] text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              PASS N PLAY
            </span>
          </button>

          {/* SNAKES & LADDERS */}
          <button
            type="button"
            onClick={click(onStartSnakesLadders)}
            className="relative flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
            aria-label="Play Snakes and Ladders"
          >
            <img
              src={SNAKES_LADDERS_IMAGE}
              alt=""
              draggable={false}
              className="w-full aspect-square rounded-[22%] select-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]"
            />
            <span className="text-[11px] leading-tight font-black tracking-wide text-[var(--text-light)] text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              SNAKES &amp; LADDERS
            </span>
          </button>

          {/* VS COMPUTER: same size, centred under the two tiles above */}
          <button
            type="button"
            onClick={click(onStartVsComputer)}
            className="relative col-span-2 justify-self-center w-[calc(50%-0.75rem)] flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
            aria-label="Play against the computer"
          >
            <img
              src={VS_COMPUTER_IMAGE}
              alt=""
              draggable={false}
              className="w-full aspect-square rounded-[22%] select-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]"
            />
            <span className="text-[11px] leading-tight font-black tracking-wide text-[var(--text-light)] text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              VS COMPUTER
            </span>
          </button>
        </main>
      </div>

      {/* ============================ DOCK ============================ */}
      <nav
        className="relative z-20 flex items-stretch h-16 border-t-2 border-[var(--ui-arcade-g2)]"
        style={{ backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-stage-2), var(--ui-arcade-stage-3))' }}
        aria-label="Main navigation"
      >
        <div
          className="flex flex-col items-center justify-center gap-0.5 w-24 text-[var(--ui-arcade-g1)]"
          style={{ backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-stage-1), var(--ui-arcade-stage-2))' }}
          aria-current="page"
        >
          <House className="w-6 h-6" />
          <span className="text-[11px] leading-none font-extrabold tracking-wide uppercase">Home</span>
        </div>

        <button
          type="button"
          onClick={click(onOpenSettings)}
          title="Settings & Custom Game Rules"
          aria-label="Settings and Custom Game Rules"
          className="flex items-center justify-center w-24 cursor-pointer active:scale-95 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <img
            src="/settings_icon.png"
            alt=""
            draggable={false}
            className="w-8 h-auto select-none pointer-events-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.55)]"
          />
        </button>
      </nav>

      {/* Toast */}
      {toastMessage && (
        <div
          className="absolute bottom-24 inset-x-3 z-50 flex items-center justify-center animate-in fade-in slide-in-from-bottom-3 duration-200"
          onMouseEnter={clearToastTimer}
          onMouseLeave={() => {
            clearToastTimer();
            toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 3200);
          }}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-950/95 border-2 border-amber-400/80 text-amber-200 text-sm font-bold shadow-2xl backdrop-blur-md">
            <span className="flex-1 drop-shadow">{toastMessage}</span>
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                clearToastTimer();
              }}
              className="p-1 rounded-full text-slate-400 hover:text-white transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
