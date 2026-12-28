import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Check } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { timeUntil } from '../utils/dailySpin';
import {
  claimGift,
  claimMission,
  claimMissionBonus,
  GIFT_COINS,
  giftInfo,
  MISSION_BONUS_COINS,
  MISSION_COINS,
  missionsInfo,
} from '../utils/rewards';
import { BottomSheet } from './BottomSheet';
import { CoinIcon } from './CoinIcon';
import { PrimaryButton } from './SetupUI';

interface RewardModalProps {
  open: boolean;
  onClose: () => void;
  /** Coins just taken; they are already marked as taken on the phone. */
  onCoins: (amount: number) => void;
}

const SAVE_FAILED = 'Could not save on this phone. Free some space and try again.';

/** The time, moving every second while the sheet is open. */
function useClock(open: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [open]);
  return now;
}

/** Runs a claim, adds its coins with a sound, and remembers when the phone could not save it. */
function useClaim(open: boolean, onCoins: (amount: number) => void) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [open]);
  /** `ready` tells a failed save (still ready) from a quick second tap (already taken). */
  const claim = (take: (now: Date) => number, ready: (now: Date) => boolean) => {
    const coins = take(new Date());
    if (coins === 0) {
      setFailed(ready(new Date()));
      return;
    }
    setFailed(false);
    onCoins(coins);
    soundEngine.playWheelWin();
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, disableForReducedMotion: true });
  };
  return { failed, claim };
}

/** Daily gift sheet: seven days in a row, more coins every day. */
export const DailyGiftModal: React.FC<RewardModalProps> = ({ open, onClose, onCoins }) => {
  const now = useClock(open);
  const { failed, claim } = useClaim(open, onCoins);
  if (!open) return null;
  const gift = giftInfo(now);
  return (
    <BottomSheet open={open} onClose={onClose} title="Daily Gift" subtitle="Come back every day for a bigger gift" className="text-ink">
      <ol className="grid grid-cols-4 gap-2 pt-1" aria-label="Gifts of the seven days">
        {GIFT_COINS.map((coins, i) => {
          const day = i + 1;
          const taken = day < gift.step || (day === gift.step && !gift.ready);
          const today = day === gift.step;
          return (
            <li
              key={day}
              aria-current={today ? 'date' : undefined}
              className={`relative flex flex-col items-center gap-1 py-2.5 rounded-2xl border-2 ${day === 7 ? 'col-span-2' : ''} ${
                today ? 'border-[var(--ui-gold)] bg-ink/15' : 'border-ink/10 bg-ink/5'
              }`}
            >
              <span className={`text-[11px] font-extrabold ${today ? 'text-gold' : 'text-ink/75'}`}>{today ? 'Today' : `Day ${day}`}</span>
              <CoinIcon className={day === 7 ? 'w-10 h-10' : 'w-8 h-8'} />
              <span className="text-sm font-black tabular-nums">{coins}</span>
              {taken && (
                <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-full bg-[var(--ui-gold)] text-[var(--ui-page)]">
                  <Check className="w-3.5 h-3.5" strokeWidth={3.5} aria-hidden="true" />
                  <span className="sr-only">Taken</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="min-h-5 my-3 text-center text-xs font-bold text-ink/75" role="status">
        {failed ? SAVE_FAILED : gift.ready ? 'Miss a day and it starts again at day 1' : `You got ${gift.coins} coins today`}
      </p>
      <PrimaryButton onClick={() => claim(claimGift, t => giftInfo(t).ready)} disabled={!gift.ready} className={`w-full max-w-72 mx-auto tabular-nums ${gift.ready ? '' : '!text-ink/80'}`}>
        {gift.ready ? `Take ${gift.coins} coins` : `Next gift in ${gift.nextAt ? timeUntil(gift.nextAt, now) : ''}`}
      </PrimaryButton>
    </BottomSheet>
  );
};

/** Right side of a mission row: the coins it pays, a Claim button, or a tick. */
const MissionAction: React.FC<{ label: string; coins: number; ready: boolean; claimed: boolean; onClaim: () => void }> = ({ label, coins, ready, claimed, onClaim }) =>
  claimed ? (
    <span className="flex items-center gap-1 text-xs font-extrabold text-ink/75">
      <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" />
      Done
    </span>
  ) : ready ? (
    <PrimaryButton onClick={onClaim} className="px-4 tabular-nums">
      <span aria-hidden="true">+{coins}</span>
      <span className="sr-only">{`Claim ${coins} coins: ${label}`}</span>
      <CoinIcon className="w-5 h-5" />
    </PrimaryButton>
  ) : (
    <span className="flex items-center gap-1 text-sm font-black tabular-nums text-gold">
      <CoinIcon className="w-6 h-6" />
      {coins}
    </span>
  );

/** Daily missions sheet: three small goals and a bonus for doing all of them. */
export const MissionsModal: React.FC<RewardModalProps> = ({ open, onClose, onCoins }) => {
  const now = useClock(open);
  const { failed, claim } = useClaim(open, onCoins);
  if (!open) return null;
  const info = missionsInfo(now);
  const claimedCount = info.missions.filter(m => m.claimed).length;
  return (
    <BottomSheet open={open} onClose={onClose} title="Daily Missions" subtitle={`New missions in ${timeUntil(info.nextAt, now)}`} className="text-ink">
      <ul className="flex flex-col gap-2">
        {info.missions.map(m => (
          <li key={m.id} className="flex items-center gap-3 min-h-16 px-3 py-2 rounded-2xl border border-ink/10 bg-ink/5">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold leading-tight">{m.text}</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="relative flex-1 h-2 rounded-full bg-ink/15 overflow-hidden" aria-hidden="true">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--ui-gold)]" style={{ width: `${(m.done / m.goal) * 100}%` }} />
                </span>
                <span className="text-xs font-black tabular-nums text-ink/80">
                  {m.done}/{m.goal}
                </span>
              </div>
            </div>
            <MissionAction label={m.text} coins={MISSION_COINS} ready={m.ready} claimed={m.claimed} onClaim={() => claim(t => claimMission(m.id, t), t => missionsInfo(t).missions.some(x => x.id === m.id && x.ready))} />
          </li>
        ))}
        <li className="flex items-center gap-3 min-h-16 px-3 py-2 rounded-2xl border-2 border-[var(--ui-gold)] bg-ink/10">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold leading-tight">All three claimed</p>
            <p className="mt-1 text-xs font-bold tabular-nums text-ink/80">{claimedCount} of 3</p>
          </div>
          <MissionAction label="all three missions" coins={MISSION_BONUS_COINS} ready={info.bonusReady} claimed={info.bonusClaimed} onClaim={() => claim(claimMissionBonus, t => missionsInfo(t).bonusReady)} />
        </li>
      </ul>
      {failed && <p className="mt-3 text-center text-xs font-bold" role="alert">{SAVE_FAILED}</p>}
    </BottomSheet>
  );
};
