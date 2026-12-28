import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { formatCoins } from '../utils/coins';
import { CoinIcon } from './CoinIcon';
import { LeaderboardModal } from './LeaderboardModal';
import { SpinWheelModal } from './SpinWheelModal';
import { DailyGiftModal, MissionsModal } from './RewardModals';
import { PowerCard, PowerIntro } from './PowerIntro';
import { isPowerIntroSeen, markPowerIntroSeen } from '../utils/powerIntro';
import { isSpinReady, SpinPrize } from '../utils/dailySpin';
import { getOwnerLevel, getOwnerXp } from '../utils/playerStats';
import { LEVEL_REWARD_COINS, nextCoinLevel } from '../utils/levels';
import { currentStreak, giftInfo, missionsInfo } from '../utils/rewards';
import { AdminProfile, loadAdminProfile } from '../utils/customSettings';
import { Flame, Snowflake, Volume2, VolumeX, X, Zap } from 'lucide-react';

interface HomeScreenProps {
  onStartPassNPlay: () => void;
  onStartSnakesLadders: () => void;
  onStartVsComputer: () => void;
  onOpenSettings: () => void;
  /** true while the Settings window is open; the profile is re-read when it closes */
  settingsOpen: boolean;
  /** Saves the daily-spin prize (called when the wheel starts). */
  onSpinStart: (prize: SpinPrize) => void;
  /** The wheel has stopped: show what the prize changed. */
  onSpinEnd: () => void;
  /** Adds coins of the daily gift or a mission. */
  onCoins: (amount: number) => void;
  coins: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

/** The three board powers on the ring, in intro order. Names and hints match the Powers section in Settings. */
const POWERS = [
  { id: 'red', label: 'Red Jump', hint: 'jumps 1 to 5 steps forward or backward', Icon: Zap,
    intro: 'Jump 1 to 5 steps, forward or back.', note: 'Risky! Not in normal Ludo.', cardSide: 'below' },
  { id: 'freeze', label: 'Freeze', hint: 'a token that lands on it is frozen', Icon: Snowflake,
    intro: 'Land here and your token misses a turn.', note: 'Careful! Others can cut a frozen token.', cardSide: 'above' },
  { id: 'yellow', label: 'Yellow Jump', hint: 'jumps 1 to 5 steps forward only', Icon: Zap,
    intro: 'Jump 1 to 5 steps, always forward.', note: 'Pure luck! Not in normal Ludo.', cardSide: 'above' },
] as const;

/** Glass button of one game mode: picture on the left, name on the right. */
const ModeButton: React.FC<{ art: React.ReactNode; label: string; tag?: string; onClick: () => void }> = ({ art, label, tag, onClick }) => (
  <button type="button" onClick={onClick} className="home-glass home-press home-mode" aria-label={tag ? `${label} (${tag})` : label}>
    <span className="home-mode-art" aria-hidden="true">{art}</span>
    <span className="home-mode-label">{label}</span>
    {tag && <span className="home-tag">{tag}</span>}
  </button>
);

/** Round picture button with a name plate (Daily Gift, Spin, Missions); `ready` adds a dot. */
const ExtraButton: React.FC<{ image: string; label: string; ready?: boolean; onClick: () => void }> = ({ image, label, ready, onClick }) => (
  <button type="button" onClick={onClick} className="home-press home-extra" aria-label={ready ? `${label}, ready` : label}>
    {ready && <span className="home-extra-dot" aria-hidden="true" />}
    <span className="home-glass home-extra-disc"><img src={image} alt="" draggable={false} /></span>
    <span className="home-extra-label">{label}</span>
  </button>
);

/** Round gold-ringed profile badge: the player's photo, or their emoji avatar. */
const ProfileBadge: React.FC<{ profile: AdminProfile }> = ({ profile }) => (
  <span
    className="relative flex items-center justify-center w-11 h-11 shrink-0 rounded-full p-[3px] shadow-[0_3px_8px_rgba(0,0,0,0.55)]"
    style={{ backgroundImage: 'linear-gradient(145deg, var(--ui-arcade-g1), var(--ui-arcade-g2) 55%, var(--ui-arcade-g3))' }}
  >
    <span
      className="flex items-center justify-center w-full h-full rounded-full overflow-hidden text-[22px] leading-none"
      style={{ backgroundImage: 'linear-gradient(160deg, var(--ui-tile-1), var(--ui-tile-3))' }}
    >
      {profile.photo ? (
        <img src={profile.photo} alt="" draggable={false} className="w-full h-full object-cover" />
      ) : (
        <span aria-hidden="true">{profile.avatar}</span>
      )}
    </span>
  </span>
);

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

/** Two players side by side (Pass N Play). */
const PeopleIcon: React.FC = () => {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <GoldGradient id={id} />
      <g fill={`url(#${id})`} stroke={DOCK_STROKE} strokeWidth="1.2" strokeLinejoin="round">
        <circle cx="27" cy="13" r="5.5" />
        <path d="M17.5 33v-3.5a9.5 9.5 0 0 1 19 0V33z" />
        <circle cx="15" cy="14.5" r="6.5" />
        <path d="M3.5 36v-3a11.5 11.5 0 0 1 23 0v3z" />
      </g>
    </svg>
  );
};

/** One slot of the bottom dock: icon over its label; the current page is highlighted. */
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
    className={`home-dock-item ${active ? 'is-active' : ''}`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartPassNPlay,
  onStartSnakesLadders,
  onStartVsComputer,
  onOpenSettings,
  settingsOpen,
  onSpinStart,
  onSpinEnd,
  onCoins,
  coins,
  soundEnabled,
  onToggleSound,
}) => {
  const [profile, setProfile] = useState<AdminProfile>(() => loadAdminProfile());
  const [level, setLevel] = useState(() => getOwnerLevel(profile.name));
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  useEffect(() => {
    if (!settingsOpen) {
      const p = loadAdminProfile();
      setProfile(p);
      setLevel(getOwnerLevel(p.name));
    }
  }, [settingsOpen]);

  // Daily spin. `now` moves on every 20 s and when the app comes back, so the dot returns after midnight.
  const [spinOpen, setSpinOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  /** Balance shown while the wheel turns, so the header does not give the prize away. */
  const [heldCoins, setHeldCoins] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const startSpin = (prize: SpinPrize) => {
    setHeldCoins(coins);
    onSpinStart(prize);
    setNow(new Date());
  };
  const endSpin = () => {
    setHeldCoins(null);
    setLevel(getOwnerLevel(profile.name));
    onSpinEnd();
  };
  const shownCoins = heldCoins ?? coins;

  // Read again on every render: the clock above, a claim or a new balance all render the page.
  const [giftOpen, setGiftOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const nextReward = nextCoinLevel(getOwnerXp());
  const streak = currentStreak(now);

  /** Cards of the power intro on screen: all three the first time, one when a power is tapped. */
  const [introCards, setIntroCards] = useState<readonly PowerCard[] | null>(null);
  const homeIsFree = !settingsOpen && !spinOpen && !giftOpen && !missionsOpen && !leaderboardOpen && !introCards;
  useEffect(() => {
    if (!homeIsFree || isPowerIntroSeen()) return;
    const timer = setTimeout(() => setIntroCards(POWERS), 600);
    return () => clearTimeout(timer);
  }, [homeIsFree]);
  const closeIntro = useCallback(() => {
    if (introCards === POWERS) markPowerIntroSeen();
    setIntroCards(null);
  }, [introCards]);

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
      className="home-screen relative w-full h-full select-none overflow-hidden flex flex-col font-['Nunito',sans-serif]"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <img src="/app_bg.jpg" alt="" draggable={false} className="ui-photo home-pattern" />

      {/* ============================ HEADER ============================ */}
      <header className="relative z-20 flex items-center gap-2 px-3 pt-3">
        {/* Profile (opens Settings, where the name / picture are changed) */}
        <button
          type="button"
          onClick={click(onOpenSettings)}
          className="home-glass home-press flex items-center gap-2 min-w-0 h-12 pr-4 rounded-full"
          title="Profile"
          aria-label={`Profile: ${profile.name}, level ${level.level}`}
        >
          <ProfileBadge profile={profile} />
          <span className="flex flex-col items-start gap-1.5 min-w-0 text-left">
            <span className="max-w-full truncate text-sm leading-none font-extrabold text-ink">{profile.name}</span>
            <span className="flex items-center gap-1.5">
              <span className="text-[11px] leading-none font-black tabular-nums whitespace-nowrap text-gold">Lv {level.level}</span>
              <span className="relative w-14 min-w-6 shrink h-1.5 rounded-full bg-black/35 overflow-hidden" aria-hidden="true">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--ui-arcade-g2)]"
                  style={{ width: `${Math.round((level.xpIntoLevel / level.xpForNext) * 100)}%` }}
                />
              </span>
            </span>
          </span>
        </button>

        <div className="flex-1" />

        <div
          className="home-glass flex items-center gap-1.5 h-11 pl-1.5 pr-3.5 rounded-full shrink-0"
          role="status"
          aria-label={`Coins: ${formatCoins(shownCoins)}`}
        >
          <CoinIcon className="w-8 h-8" />
          <span className="min-w-[2ch] text-right text-sm font-black tabular-nums text-ink">{formatCoins(shownCoins)}</span>
        </div>

        <button
          type="button"
          onClick={click(onToggleSound)}
          className="home-glass home-press flex items-center justify-center w-11 h-11 rounded-full shrink-0 text-gold"
          title="Toggle Sound"
          aria-label="Toggle Sound"
          aria-pressed={soundEnabled}
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-rose-300 light:text-rose-700" />}
        </button>
      </header>

      <div className="home-body relative z-10 flex-1 min-h-0 flex flex-col">
        {/* ============================ RING, BOARD AND POWERS ============================ */}
        <section className="home-hero" aria-label="Ludo">
          <div className="home-stage">
            <div className="home-ring" aria-hidden="true" />
            <h1 className="sr-only">Ludo</h1>
            <img src="/home_board.webp" alt="" draggable={false} className="home-board" />
            {POWERS.map((power) => {
              const { id, label, hint, Icon } = power;
              return (
              <button
                key={id}
                type="button"
                onClick={click(() => setIntroCards([power]))}
                className={`home-power home-power-${id}`}
                aria-label={`${label}: ${hint}`}
              >
                <span className="home-orb"><Icon aria-hidden="true" /></span>
                <span className="home-power-label">{label}</span>
              </button>
              );
            })}
          </div>

          <div className="home-extras home-extras-left">
            <ExtraButton image="/home_gift.webp" label="Daily Gift" ready={giftInfo(now).ready} onClick={click(() => { setNow(new Date()); setGiftOpen(true); })} />
          </div>
          <div className="home-extras home-extras-right">
            <ExtraButton image="/home_spin.webp" label="Spin" ready={isSpinReady(now)} onClick={click(() => { setNow(new Date()); setSpinOpen(true); })} />
            <ExtraButton image="/home_missions.webp" label="Missions" ready={missionsInfo(now).anyReady} onClick={click(() => { setNow(new Date()); setMissionsOpen(true); })} />
          </div>
        </section>

        {/* ============================ GAME MODES ============================ */}
        <main className="home-modes">
          <div className="home-glass home-next" role="group" aria-label="Next reward">
            {streak > 0 && (
              <span className="flex items-center gap-0.5 shrink-0 text-gold" aria-label={`${streak} ${streak === 1 ? 'win' : 'wins in a row'} against the computer`} role="img">
                <Flame className="w-4 h-4" fill="currentColor" />
                {streak}
              </span>
            )}
            <span className="shrink-0">Level {nextReward.level}</span>
            <span className="home-next-bar" aria-hidden="true">
              <span style={{ width: `${Math.round(nextReward.progress * 100)}%` }} />
            </span>
            <span className="sr-only">{`${nextReward.xpLeft} XP left for`}</span>
            <span className="flex items-center gap-1 shrink-0 text-gold">
              <CoinIcon className="w-5 h-5" />
              {LEVEL_REWARD_COINS}
            </span>
          </div>
          <ModeButton
            art={<img src="/home_online.webp" alt="" draggable={false} />}
            label="Play Online"
            tag="Soon"
            onClick={click(() => showToast('Play Online is not ready yet'))}
          />
          <ModeButton art={<PeopleIcon />} label="Pass N Play" onClick={click(onStartPassNPlay)} />
          <ModeButton
            art={<img src="/home_snake.webp" alt="" draggable={false} />}
            label="Snakes & Ladders"
            onClick={click(onStartSnakesLadders)}
          />
          <ModeButton
            art={<img src="/home_robot.webp" alt="" draggable={false} />}
            label="Vs Computer"
            onClick={click(onStartVsComputer)}
          />
        </main>
      </div>

      {/* ============================ DOCK ============================ */}
      <nav className="home-dock relative z-20" aria-label="Main navigation">
        <DockItem icon={<HomeIcon className="w-7 h-7" />} label="Home" active />
        <DockItem
          icon={<TrophyIcon className="w-7 h-7" />}
          label="Leaderboard"
          onClick={click(() => setLeaderboardOpen(true))}
        />
        <DockItem
          icon={<GearIcon className="w-7 h-7" />}
          label="Settings"
          ariaLabel="Settings and Custom Game Rules"
          onClick={click(onOpenSettings)}
        />
      </nav>

      <LeaderboardModal open={leaderboardOpen} ownerName={profile.name} onClose={() => setLeaderboardOpen(false)} />

      <SpinWheelModal open={spinOpen} onClose={() => setSpinOpen(false)} onSpinStart={startSpin} onSpinEnd={endSpin} />

      <DailyGiftModal open={giftOpen} onClose={() => setGiftOpen(false)} onCoins={onCoins} />
      <MissionsModal open={missionsOpen} onClose={() => setMissionsOpen(false)} onCoins={onCoins} />

      {introCards && <PowerIntro powers={introCards} onClose={closeIntro} />}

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
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-ui-950/95 border-2 border-amber-400/80 text-amber-200 light:text-amber-800 text-sm font-bold shadow-2xl backdrop-blur-md">
            <span className="flex-1 drop-shadow">{toastMessage}</span>
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                clearToastTimer();
              }}
              className="p-1 rounded-full text-ui-400 hover:text-ink transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-300"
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
