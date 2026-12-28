/**
 * Free coins of the phone's owner (no React): match coins, the 7-day gift, daily missions and the
 * win streak against the computer. Everything is one saved record.
 *
 * Each function saves first and only then returns the coins to add, so closing the app or a full
 * phone can never pay twice. Days only move forward: turning the phone's date back gives nothing.
 */
import { dayOf } from './dailySpin';
import { ownerSeatOf, type MatchSeat } from './playerStats';

export const REWARDS_STORAGE_KEY = 'ludo_rewards';
export const MATCH_WIN_COINS = 15;
export const MATCH_FINISH_COINS = 5;
export const PAID_MATCHES_PER_DAY = 5;
export const GIFT_COINS: readonly number[] = [20, 30, 40, 50, 60, 80, 150];
export const MISSION_COINS = 20;
export const MISSION_BONUS_COINS = 30;
/** Wins in a row against the computer -> coins. After the last one the count starts again. */
export const STREAK_COINS: Readonly<Record<number, number>> = { 3: 30, 5: 60, 10: 150 };
const STREAK_END = Math.max(...Object.keys(STREAK_COINS).map(Number));

export type Counter = 'play' | 'win' | 'snake' | 'beat' | 'cut' | 'home';
const COUNTERS: readonly Counter[] = ['play', 'win', 'snake', 'beat', 'cut', 'home'];
type MissionDef = { id: string; counter: Counter; goal: number; text: string };

/** One easy, one playing and one hard mission a day, each picked from its own list. */
const MISSION_LISTS: readonly (readonly MissionDef[])[] = [
  [
    { id: 'play2', counter: 'play', goal: 2, text: 'Finish 2 matches' },
    { id: 'snake1', counter: 'snake', goal: 1, text: 'Finish a Snakes & Ladders match' },
  ],
  [
    { id: 'cut3', counter: 'cut', goal: 3, text: 'Cut 3 tokens in Ludo' },
    { id: 'home4', counter: 'home', goal: 4, text: 'Bring 4 Ludo tokens home' },
  ],
  [
    { id: 'beat1', counter: 'beat', goal: 1, text: 'Beat the computer' },
    { id: 'win2', counter: 'win', goal: 2, text: 'Win 2 matches' },
  ],
];

type RewardState = {
  /** The day the counts below belong to. */
  day: string;
  counts: Record<Counter, number>;
  claimed: string[];
  bonusClaimed: boolean;
  paidMatches: number;
  giftDay: string;
  /** Gift taken last, 1 to 7 (0 = none yet). */
  giftStep: number;
  streak: number;
  /** A match against the computer has started and not finished. */
  computerMatchOpen: boolean;
};

const noCounts = (): Record<Counter, number> => ({ play: 0, win: 0, snake: 0, beat: 0, cut: 0, home: 0 });
const whole = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const dayText = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

function load(now: Date): RewardState {
  let saved: any = null;
  try {
    saved = JSON.parse(localStorage.getItem(REWARDS_STORAGE_KEY) ?? 'null');
  } catch {}
  const today = dayOf(now);
  const day = dayText(saved?.day);
  const sameDay = !!day && day >= today;
  const counts = noCounts();
  if (sameDay) for (const c of COUNTERS) counts[c] = whole(saved.counts?.[c], 9999);
  return {
    day: sameDay ? day : today,
    counts,
    claimed: sameDay && Array.isArray(saved.claimed) ? saved.claimed.filter((v: unknown) => typeof v === 'string') : [],
    bonusClaimed: sameDay && saved.bonusClaimed === true,
    paidMatches: sameDay ? whole(saved.paidMatches, PAID_MATCHES_PER_DAY) : 0,
    giftDay: dayText(saved?.giftDay),
    giftStep: whole(saved?.giftStep, GIFT_COINS.length),
    streak: whole(saved?.streak, STREAK_END - 1),
    computerMatchOpen: saved?.computerMatchOpen === true,
  };
}

function save(state: RewardState): boolean {
  try {
    localStorage.setItem(REWARDS_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

const localDay = (day: string, add = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d + add);
};

// ---- daily gift ----
export type GiftInfo = { ready: boolean; /** Gift 1 to 7 to take now, or the one taken today. */ step: number; coins: number; nextAt: Date | null };

export function giftInfo(now: Date): GiftInfo {
  const s = load(now);
  const today = dayOf(now);
  if (s.giftDay && s.giftDay >= today) {
    const step = Math.max(1, s.giftStep);
    return { ready: false, step, coins: GIFT_COINS[step - 1], nextAt: localDay(s.giftDay, 1) };
  }
  const inARow = !!s.giftDay && dayOf(localDay(s.giftDay, 1)) === today;
  const step = inARow ? (s.giftStep % GIFT_COINS.length) + 1 : 1;
  return { ready: true, step, coins: GIFT_COINS[step - 1], nextAt: null };
}

/** Takes today's gift. 0 when it is already taken or cannot be saved. */
export function claimGift(now: Date): number {
  const gift = giftInfo(now);
  if (!gift.ready) return 0;
  return save({ ...load(now), giftDay: dayOf(now), giftStep: gift.step }) ? gift.coins : 0;
}

// ---- daily missions ----
export type Mission = { id: string; text: string; goal: number; done: number; claimed: boolean; ready: boolean };
export type MissionsInfo = { missions: Mission[]; bonusReady: boolean; bonusClaimed: boolean; anyReady: boolean; nextAt: Date };

/** Whole days since 1970 for a saved day; the same on every phone, also when clocks change. */
const dayNumber = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};
const missionsOf = (day: string): MissionDef[] =>
  MISSION_LISTS.map((list, i) => list[Math.floor(dayNumber(day) / (i + 1)) % list.length]);

export function missionsInfo(now: Date): MissionsInfo {
  const s = load(now);
  const missions = missionsOf(s.day).map(({ id, text, goal, counter }) => {
    const done = Math.min(goal, s.counts[counter]);
    const claimed = s.claimed.includes(id);
    return { id, text, goal, done, claimed, ready: !claimed && done >= goal };
  });
  const bonusReady = !s.bonusClaimed && missions.every(m => m.claimed);
  return { missions, bonusReady, bonusClaimed: s.bonusClaimed, anyReady: bonusReady || missions.some(m => m.ready), nextAt: localDay(s.day, 1) };
}

/** Takes the coins of one finished mission. 0 when it is not finished, already taken, or cannot be saved. */
export function claimMission(id: string, now: Date): number {
  if (!missionsInfo(now).missions.find(m => m.id === id)?.ready) return 0;
  const s = load(now);
  return save({ ...s, claimed: [...s.claimed, id] }) ? MISSION_COINS : 0;
}

export function claimMissionBonus(now: Date): number {
  if (!missionsInfo(now).bonusReady) return 0;
  return save({ ...load(now), bonusClaimed: true }) ? MISSION_BONUS_COINS : 0;
}

/** Counts something the owner did during a Ludo match. */
export function countForMissions(counter: 'cut' | 'home', now: Date): void {
  const s = load(now);
  s.counts[counter] += 1;
  save(s);
}

// ---- matches and win streak ----
/** The streak only counts when the owner alone plays against bots; with friends the seats could be arranged. */
export function isComputerMatch(mode: string, seats: readonly MatchSeat[], ownerName: string): boolean {
  const humans = seats.filter(s => !s.isBot);
  return mode === 'VS_COMPUTER' && humans.length === 1 && seats.length > 1 && !!ownerSeatOf(humans, ownerName);
}

/** A match against the computer begins. One that was never finished (app closed) counts as left. */
export function startComputerMatch(now: Date): void {
  const s = load(now);
  save({ ...s, streak: s.computerMatchOpen ? 0 : s.streak, computerMatchOpen: true });
}

/** The owner leaves the match: an unfinished computer match ends the streak. */
export function leaveComputerMatch(now: Date): void {
  const s = load(now);
  if (s.computerMatchOpen) save({ ...s, streak: 0, computerMatchOpen: false });
}

export function currentStreak(now: Date): number {
  const s = load(now);
  return s.computerMatchOpen ? 0 : s.streak;
}

export type MatchReward = {
  matchCoins: number;
  /** Wins in a row after this match; 0 when it was not a won computer match. */
  streak: number;
  streakCoins: number;
  /** The paid matches of today were already used up. */
  limitReached: boolean;
};

/** Saves one finished match and returns its coins; null when the owner did not finish it. */
export function rewardMatch(
  match: { seats: readonly MatchSeat[]; ownerName: string; snakes: boolean; vsComputer: boolean },
  now: Date,
): MatchReward | null {
  const seat = ownerSeatOf(match.seats, match.ownerName);
  if (!seat || seat.exited) return null;
  const won = seat.rank === 1;
  const s = load(now);
  s.counts.play += 1;
  if (won) s.counts.win += 1;
  if (match.snakes) s.counts.snake += 1;

  let streak = 0;
  if (match.vsComputer) {
    if (won) {
      s.counts.beat += 1;
      streak = s.streak + 1;
    }
    s.streak = streak >= STREAK_END ? 0 : streak;
    s.computerMatchOpen = false;
  }
  const limitReached = s.paidMatches >= PAID_MATCHES_PER_DAY;
  if (!limitReached) s.paidMatches += 1;
  if (!save(s)) return null;
  return {
    matchCoins: limitReached ? 0 : won ? MATCH_WIN_COINS : MATCH_FINISH_COINS,
    streak,
    streakCoins: STREAK_COINS[streak] ?? 0,
    limitReached,
  };
}
