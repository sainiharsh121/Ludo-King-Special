import React, { useState, useEffect, useRef, useId } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { formatCoins } from '../utils/coins';
import { AdminProfile, loadAdminProfile } from '../utils/customSettings';
import { Volume2, VolumeX, Sparkles, X } from 'lucide-react';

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

/** Gold coin drawn in SVG (no image file needed): rim, face, star and a soft shine. */
const CoinIcon: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--ui-arcade-g1)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--ui-arcade-g2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--ui-arcade-g4)' }} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--ui-arcade-g2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--ui-arcade-g3)' }} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill={`url(#${id}-rim)`} />
      <circle cx="16" cy="16" r="11.5" fill={`url(#${id}-face)`} stroke="var(--ui-arcade-g4)" strokeWidth="1" />
      <path d="M16 9.5l2 4.2 4.6.6-3.4 3.1.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.4-3.1 4.6-.6z" fill="var(--ui-arcade-g1)" stroke="var(--ui-arcade-g4)" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M7.5 12.5a9.5 9.5 0 0 1 6-5.6" fill="none" stroke="white" strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

/** Shared gold gradient for the dock icons, so all three read as one set. */
const GoldGradient: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style={{ stopColor: 'var(--ui-arcade-g1)' }} />
      <stop offset="0.55" style={{ stopColor: 'var(--ui-arcade-g2)' }} />
      <stop offset="1" style={{ stopColor: 'var(--ui-arcade-g3)' }} />
    </linearGradient>
  </defs>
);

const DOCK_STROKE = 'var(--ui-arcade-shadow)';

/** House: roof, body and a rounded door. */
const HomeIcon: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <GoldGradient id={id} />
      <path d="M4 15.2 16 5l12 10.2" fill="none" stroke={DOCK_STROKE} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 14v12.5a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5V14L16 7z" fill={`url(#${id})`} stroke={DOCK_STROKE} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M4 15.2 16 5l12 10.2" fill="none" stroke={`url(#${id})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 28v-6a3 3 0 0 1 6 0v6z" fill="var(--ui-arcade-stage-2)" stroke={DOCK_STROKE} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
};

/** Trophy cup on a small base. */
const TrophyIcon: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <GoldGradient id={id} />
      <path d="M9 7.5H5.5v2.5a5 5 0 0 0 5 5M23 7.5h3.5v2.5a5 5 0 0 1-5 5" fill="none" stroke={DOCK_STROKE} strokeWidth="4" strokeLinecap="round" />
      <path d="M9 7.5H5.5v2.5a5 5 0 0 0 5 5M23 7.5h3.5v2.5a5 5 0 0 1-5 5" fill="none" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" />
      <path d="M8.5 4.5h15v6a7.5 7.5 0 0 1-15 0z" fill={`url(#${id})`} stroke={DOCK_STROKE} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M14 17.5h4l.8 4.5h-5.6z" fill="var(--ui-arcade-g3)" stroke={DOCK_STROKE} strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="9.5" y="22" width="13" height="5.5" rx="1.5" fill={`url(#${id})`} stroke={DOCK_STROKE} strokeWidth="1.4" />
      <path d="m16 7.6 1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z" fill="var(--ui-arcade-g1)" stroke={DOCK_STROKE} strokeWidth="0.6" strokeLinejoin="round" />
    </svg>
  );
};

/** Eight-tooth gear in neutral silver-grey, like the system Settings app icon. */
const GearIcon: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  const edge = 'rgb(71, 85, 105)';
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'rgb(241, 245, 249)' }} />
          <stop offset="0.55" style={{ stopColor: 'rgb(203, 213, 225)' }} />
          <stop offset="1" style={{ stopColor: 'rgb(148, 163, 184)' }} />
        </linearGradient>
      </defs>
      <g stroke={edge} strokeWidth="1.4" strokeLinejoin="round">
        {teeth.map((deg) => (
          <rect key={deg} x="13.2" y="2.5" width="5.6" height="7" rx="1.4" fill={`url(#${id})`} transform={`rotate(${deg} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="10" fill={`url(#${id})`} />
      </g>
      <circle cx="16" cy="16" r="4.2" fill="rgb(100, 116, 139)" stroke={edge} strokeWidth="1.4" />
    </svg>
  );
};

/** One slot of the bottom dock: icon over a small label; the current page gets a gold pill. */
const DockItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}> = ({ icon, label, active, onClick, ariaLabel }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={ariaLabel ?? label}
    aria-current={active ? 'page' : undefined}
    className={`group relative flex flex-1 flex-col items-center justify-center gap-1 h-full rounded-2xl cursor-pointer transition duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
      active ? 'bg-white/15 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)]' : 'hover:bg-white/5'
    }`}
  >
    <span className={`transition duration-200 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)] ${active ? '' : 'opacity-80 group-hover:opacity-100'}`}>
      {icon}
    </span>
    <span
      className={`text-[10px] leading-none font-extrabold tracking-wider uppercase ${
        active ? 'text-[var(--ui-arcade-g1)]' : 'text-[var(--text-light)] opacity-70'
      }`}
    >
      {label}
    </span>
  </button>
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
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-950/40 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-slate-950/50 to-transparent pointer-events-none" />

      {/* ============================ HEADER ============================ */}
      <header className="relative z-20 flex items-center gap-2 px-3 pt-3">
        {/* Profile (opens Settings, where the name / picture are changed) */}
        <button
          type="button"
          onClick={click(onOpenSettings)}
          className="flex items-center gap-2 min-w-0 pr-3 rounded-full border border-white/15 backdrop-blur-md cursor-pointer active:scale-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
          title="Profile"
          aria-label={`Profile: ${profile.name}`}
        >
          <ProfileBadge profile={profile} />
          <span className="truncate text-[13px] font-extrabold text-[var(--text-light)]">{profile.name}</span>
        </button>

        <div className="flex-1" />

        {/* Coins: glass pill with a thin gold rim, coin sitting on its left edge */}
        <div
          className="flex items-center gap-1.5 h-9 pl-0.5 pr-3.5 rounded-full border-[1.5px] border-amber-300/70 backdrop-blur-md shadow-[0_4px_12px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.18)]"
          style={{ backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.05))' }}
          role="status"
          aria-label={`Coins: ${formatCoins(coins)}`}
        >
          <CoinIcon className="w-8 h-8 -my-1 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" />
          <span className="min-w-[2ch] text-right text-sm font-black tabular-nums tracking-wide text-[var(--ui-arcade-g1)] drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
            {formatCoins(coins)}
          </span>
        </div>

        <button
          type="button"
          onClick={click(onToggleSound)}
          className="p-2 rounded-full border border-white/20 backdrop-blur-md text-amber-300 hover:text-white transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
          title="Toggle Sound"
          aria-label="Toggle Sound"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
        </button>

        {onShowSplash && (
          <button
            type="button"
            onClick={click(onShowSplash)}
            className="p-2 rounded-full border border-white/20 backdrop-blur-md text-amber-300 hover:text-white transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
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
      <div className="relative z-20 px-3 pt-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
        <nav
          className="flex items-stretch gap-1 h-[60px] p-1 rounded-[22px] border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.3)]"
          style={{ backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.05))' }}
          aria-label="Main navigation"
        >
          <DockItem icon={<HomeIcon className="w-8 h-8" />} label="Home" active />
          <DockItem
            icon={<TrophyIcon className="w-8 h-8" />}
            label="Leaderboard"
            onClick={click(() => showToast('Leaderboard abhi ban raha hai, jald hi milega!'))}
          />
          <DockItem
            icon={<GearIcon className="w-8 h-8" />}
            label="Settings"
            ariaLabel="Settings and Custom Game Rules"
            onClick={click(onOpenSettings)}
          />
        </nav>
      </div>

      {/* Toast */}
      {toastMessage && (
        <div
          className="absolute bottom-28 inset-x-3 z-50 flex items-center justify-center animate-in fade-in slide-in-from-bottom-3 duration-200"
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
