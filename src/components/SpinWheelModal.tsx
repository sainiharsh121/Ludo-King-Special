import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { UserRound } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { lockedAvatars } from '../utils/avatarShop';
import {
  isSpinReady,
  landingRotation,
  nextSpinAt,
  NO_AVATAR_XP,
  prizeLabel,
  SLICE_DEG,
  SPIN_SEGMENTS,
  SpinPrize,
  spinOnce,
  spinProgress,
  tickTimes,
  timeUntil,
  todaysPrizeLabel,
} from '../utils/dailySpin';
import { BottomSheet } from './BottomSheet';
import { CoinIcon } from './CoinIcon';
import { FOCUS_RING, PrimaryButton } from './SetupUI';

interface SpinWheelModalProps {
  open: boolean;
  onClose: () => void;
  /** Called the moment the spin starts: the prize must be saved here, before the wheel turns. */
  onSpinStart: (prize: SpinPrize) => void;
  /** Called when the wheel stops, or when the sheet closes while it still turns. */
  onSpinEnd: () => void;
}

const SPIN_MS = 5200;
const SPIN_FRAMES = 80;

const SLICE_FILL = [
  'var(--ui-arcade-g4)',
  'var(--ui-arcade-stage-1)',
  'var(--ui-arcade-shadow)',
  'var(--seat-purple)',
  'var(--ui-arcade-g4)',
  'var(--ui-arcade-stage-2)',
  'var(--ui-home-red-2)',
  'var(--ui-arcade-stage-3)',
];

const point = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(150 + r * Math.cos(a)).toFixed(2)} ${(150 + r * Math.sin(a)).toFixed(2)}`;
};
const SLICE_PATH = `M150 150 L${point(-SLICE_DEG / 2, 138)} A138 138 0 0 1 ${point(SLICE_DEG / 2, 138)} Z`;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface WheelProps {
  rotation: number;
  avatarOpen: boolean;
  wheelRef: React.Ref<SVGSVGElement>;
  pointerRef: React.Ref<SVGSVGElement>;
}

/** The wheel itself; slice 0 is at the top when rotation is 0. */
const Wheel: React.FC<WheelProps> = ({ rotation, avatarOpen, wheelRef, pointerRef }) => (
  <div className="relative w-[min(17.5rem,38vh)] min-w-44 aspect-square" aria-hidden="true">
    {/* clipped to the circle: the turning corners of the square picture would make the sheet scroll and shake */}
    <div className="w-full h-full overflow-hidden rounded-full">
    <svg
      ref={wheelRef}
      viewBox="0 0 300 300"
      className="w-full h-full will-change-transform"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <circle cx="150" cy="150" r="149" fill="var(--ui-arcade-g3)" />
      <circle cx="150" cy="150" r="143" fill="var(--ui-arcade-g1)" />
      {SPIN_SEGMENTS.map((s, i) => {
        const isAvatar = s.kind === 'avatar' && avatarOpen;
        return (
          <g key={i} transform={`rotate(${i * SLICE_DEG} 150 150)`}>
            <path d={SLICE_PATH} fill={SLICE_FILL[i]} stroke="var(--ui-arcade-g1)" strokeWidth="2" />
            {s.kind === 'coins' ? (
              <svg x="134" y="22" width="32" height="32" viewBox="0 0 32 32"><CoinIcon /></svg>
            ) : isAvatar ? (
              <UserRound x={136} y={24} width={28} height={28} color="var(--text-light)" strokeWidth={2.6} />
            ) : (
              <text x="150" y="46" textAnchor="middle" fontSize="19" fontWeight="900" fill="var(--ui-arcade-g1)">XP</text>
            )}
            <text x="150" y="79" textAnchor="middle" fontSize={isAvatar ? 14 : 23} fontWeight="900" fill="var(--text-light)">
              {isAvatar ? 'Avatar' : s.kind === 'avatar' ? NO_AVATAR_XP : s.amount}
            </text>
          </g>
        );
      })}
      <circle cx="150" cy="150" r="24" fill="var(--ui-arcade-g2)" stroke="var(--ui-arcade-g1)" strokeWidth="4" />
      <circle cx="150" cy="150" r="9" fill="var(--ui-arcade-shadow)" />
    </svg>
    </div>
    {/* pointer at the top; each passing slice knocks it aside */}
    <svg ref={pointerRef} viewBox="0 0 30 34" className="origin-top absolute left-1/2 -top-2.5 w-7 -translate-x-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]">
      <path d="M3 3h24L15 31z" fill="var(--text-light)" stroke="var(--ui-arcade-shadow)" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  </div>
);

/** Daily spin sheet: one free spin a day for coins, XP or an avatar. */
export const SpinWheelModal: React.FC<SpinWheelModalProps> = ({ open, onClose, onSpinStart, onSpinEnd }) => {
  const [now, setNow] = useState(() => new Date());
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<string | null>(null);
  const [showChances, setShowChances] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const wheelRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<SVGSVGElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stopTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => stopTimers, []);

  // The countdown moves every second while the sheet is open; at midnight the spin becomes ready by itself.
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  const close = () => {
    if (spinning) {
      // The prize is already saved; just skip the rest of the turn.
      stopTimers();
      setSpinning(false);
      onSpinEnd();
    }
    setWon(null);
    setSaveFailed(false);
    setShowChances(false);
    onClose();
  };

  if (!open) return null;

  const ready = isSpinReady(now);
  const next = nextSpinAt(now);
  const today = todaysPrizeLabel(now);
  // While turning, keep the slice as it was: the last locked avatar may have just been won.
  const avatarOpen = lockedAvatars().length > 0 || !!won?.startsWith('avatar') || !!today?.startsWith('avatar');

  const spin = () => {
    if (spinning) return;
    const result = spinOnce(new Date(), lockedAvatars());
    if (!result) {
      setSaveFailed(isSpinReady(new Date()));
      return;
    }
    const ms = reducedMotion() ? 300 : SPIN_MS;
    setSpinning(true);
    const to = landingRotation(rotation, result.index);
    setRotation(to); // where the wheel rests; the animation below plays on top of it
    wheelRef.current?.animate(
      Array.from({ length: SPIN_FRAMES + 1 }, (_, i) => ({
        transform: `rotate(${rotation + (to - rotation) * spinProgress(i / SPIN_FRAMES)}deg)`,
      })),
      { duration: ms },
    );
    onSpinStart(result.prize);
    setNow(new Date());
    if (ms === SPIN_MS) {
      for (const t of tickTimes(rotation, to)) {
        timers.current.push(
          setTimeout(() => {
            soundEngine.playWheelTick();
            pointerRef.current?.animate([{ rotate: '0deg' }, { rotate: '-14deg', offset: 0.3 }, { rotate: '0deg' }], { duration: 110 });
          }, ms * t),
        );
      }
    }
    timers.current.push(
      setTimeout(() => {
        setSpinning(false);
        setWon(prizeLabel(result.prize));
        soundEngine.playWheelWin();
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, disableForReducedMotion: true });
        onSpinEnd();
      }, ms),
    );
  };

  const status = spinning
    ? 'Good luck!'
    : saveFailed
      ? 'Could not save on this phone. Free some space and try again.'
      : won
        ? `You won ${won}!`
        : ready
          ? 'Your free spin is ready'
          : today
            ? `Today you won ${today}`
            : 'You have used your spin';

  return (
    <BottomSheet open={open} onClose={close} title="Daily Spin" subtitle="One free spin every day" className="text-ink">
      <div className="flex flex-col items-center gap-3 pt-2">
        <Wheel rotation={rotation} avatarOpen={avatarOpen} wheelRef={wheelRef} pointerRef={pointerRef} />

        <p className={`min-h-7 text-center font-black ${won ? 'text-lg text-gold' : 'text-sm text-ink'}`} role="status" aria-live="polite">
          {status}
        </p>

        <PrimaryButton onClick={spin} disabled={!ready || spinning} className={`w-full max-w-72 tabular-nums ${ready || spinning ? '' : '!text-ink/80'}`}>
          {spinning ? 'Spinning' : ready ? 'Spin' : `Next spin in ${next ? timeUntil(next, now) : ''}`}
        </PrimaryButton>

        <button
          type="button"
          onClick={() => {
            soundEngine.playButtonClick();
            setShowChances(v => !v);
          }}
          aria-expanded={showChances}
          className={`px-3 h-9 rounded-full text-xs font-bold text-ink/75 hover:text-ink cursor-pointer ${FOCUS_RING}`}
        >
          {showChances ? 'Hide chances' : 'Chances'}
        </button>

        {showChances && (
          <ul className="w-full max-w-72 grid grid-cols-2 gap-1.5" aria-label="Chance of each prize">
            {SPIN_SEGMENTS.map((s, i) => (
              <li key={i} className="flex justify-between px-3 py-1.5 rounded-lg bg-ink/5 text-xs font-bold">
                <span>{s.kind !== 'avatar' ? prizeLabel({ kind: s.kind, amount: s.amount }) : avatarOpen ? 'Avatar' : `${NO_AVATAR_XP} XP`}</span>
                <span className="tabular-nums text-gold">{s.chance}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BottomSheet>
  );
};
