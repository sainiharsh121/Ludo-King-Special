/**
 * XP and levels of the human players on this phone, saved in localStorage.
 *
 * The owner (the Home-screen profile) is stored under OWNER_KEY so renaming the
 * profile keeps the level; everyone else is stored by their name (trimmed, lower-case).
 * Bots are never stored.
 */
import { levelInfo, levelRewardCoins, matchXp } from './levels';

export const STATS_STORAGE_KEY = 'ludo_player_stats';
export const OWNER_KEY = '__owner__';

export type MatchSeat = { name: string; rank: number | null; exited: boolean; isBot: boolean };
export type PlayerRecord = { name: string; xp: number; games: number; wins: number };

/** Other players are stored as "p:<name>" so no name can collide with OWNER_KEY or object internals. */
const nameKey = (name: string) => `p:${name.trim().toLowerCase()}`;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function loadStats(): Record<string, PlayerRecord> {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return Object.create(null);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return Object.create(null);
    const out: Record<string, PlayerRecord> = Object.create(null);
    for (const [key, value] of Object.entries(parsed as Record<string, any>)) {
      if (!value || typeof value !== 'object' || typeof value.name !== 'string') continue;
      out[key] = { name: value.name, xp: num(value.xp), games: num(value.games), wins: num(value.wins) };
    }
    return out;
  } catch {
    return Object.create(null);
  }
}

function saveStats(stats: Record<string, PlayerRecord>): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

/** Lower is better: a win, then other finishes, then leaving. */
const resultScore = (s: MatchSeat) => (s.exited ? 1000 : s.rank ?? 999);

/** The owner's seat (their best one if the name is used twice); undefined when the owner did not play. */
export function ownerSeatOf(seats: readonly MatchSeat[], ownerName: string): MatchSeat | undefined {
  if (!ownerName.trim()) return undefined;
  return seats
    .filter(s => !s.isBot && nameKey(s.name) === nameKey(ownerName))
    .sort((a, b) => resultScore(a) - resultScore(b))[0];
}

export function recordMatch(
  seats: MatchSeat[],
  ownerName: string,
): { ownerLevelBefore: number; ownerLevelAfter: number; coinsEarned: number; ownerPlayed: boolean } {
  const stats = loadStats();
  const owner = ownerName.trim() ? nameKey(ownerName) : '';
  const ownerLevelBefore = levelInfo(stats[OWNER_KEY]?.xp ?? 0).level;

  // One entry per player: the same name twice in a match counts once, with the better result.
  const best = new Map<string, MatchSeat>();
  for (const seat of seats) {
    if (seat.isBot || !seat.name.trim()) continue;
    const key = owner && nameKey(seat.name) === owner ? OWNER_KEY : nameKey(seat.name);
    const prev = best.get(key);
    if (!prev || resultScore(seat) < resultScore(prev)) best.set(key, seat);
  }

  for (const [key, seat] of best) {
    const rec = stats[key] ?? { name: seat.name.trim(), xp: 0, games: 0, wins: 0 };
    rec.name = key === OWNER_KEY ? ownerName.trim() : seat.name.trim();
    rec.xp += matchXp(seat.rank, seat.exited);
    rec.games += 1;
    if (!seat.exited && seat.rank === 1) rec.wins += 1;
    stats[key] = rec;
  }
  saveStats(stats);

  const ownerPlayed = best.has(OWNER_KEY);
  const ownerLevelAfter = levelInfo(stats[OWNER_KEY]?.xp ?? 0).level;
  return {
    ownerLevelBefore,
    ownerLevelAfter,
    coinsEarned: ownerPlayed ? levelRewardCoins(ownerLevelBefore, ownerLevelAfter) : 0,
    ownerPlayed,
  };
}

/** XP won outside a match (daily spin): no game or win is counted. */
export function addOwnerXp(amount: number, ownerName: string): { ownerLevelBefore: number; ownerLevelAfter: number; coinsEarned: number } {
  const stats = loadStats();
  const rec = stats[OWNER_KEY] ?? { name: ownerName.trim(), xp: 0, games: 0, wins: 0 };
  const ownerLevelBefore = levelInfo(rec.xp).level;
  rec.xp += num(amount);
  stats[OWNER_KEY] = rec;
  saveStats(stats);
  const ownerLevelAfter = levelInfo(rec.xp).level;
  return { ownerLevelBefore, ownerLevelAfter, coinsEarned: levelRewardCoins(ownerLevelBefore, ownerLevelAfter) };
}

export function getOwnerXp(): number {
  return loadStats()[OWNER_KEY]?.xp ?? 0;
}

export function getOwnerLevel(_ownerName: string): ReturnType<typeof levelInfo> {
  return levelInfo(loadStats()[OWNER_KEY]?.xp ?? 0);
}

export function getLeaderboard(ownerName: string): { name: string; level: number; xp: number; isOwner: boolean }[] {
  return Object.entries(loadStats())
    .map(([key, rec]) => {
      const isOwner = key === OWNER_KEY;
      return { name: isOwner ? ownerName.trim() || rec.name : rec.name, level: levelInfo(rec.xp).level, xp: rec.xp, isOwner };
    })
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
}
