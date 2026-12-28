/**
 * Level math (pure, no storage). Everyone starts at level 1 with 0 XP.
 * Going from level L to L+1 needs 100 + 50·(L−1) XP.
 */
export const LEVEL_REWARD_EVERY = 5;
export const LEVEL_REWARD_COINS = 250;
export const WIN_XP = 100;
export const FINISH_XP = 30;

export function xpToNext(level: number): number {
  return 100 + 50 * (Math.max(1, Math.floor(level)) - 1);
}

export function levelInfo(totalXp: number): { level: number; xpIntoLevel: number; xpForNext: number } {
  let xp = Number.isFinite(totalXp) && totalXp > 0 ? Math.floor(totalXp) : 0;
  let level = 1;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  return { level, xpIntoLevel: xp, xpForNext: xpToNext(level) };
}

/** The next level that pays coins, how much XP is missing, and how far along (0 to 1) since the last one. */
export function nextCoinLevel(totalXp: number): { level: number; xpLeft: number; progress: number } {
  const { level, xpIntoLevel } = levelInfo(totalXp);
  const start = Math.floor(level / LEVEL_REWARD_EVERY) * LEVEL_REWARD_EVERY;
  const target = start + LEVEL_REWARD_EVERY;
  let all = 0;
  let done = xpIntoLevel;
  for (let l = Math.max(1, start); l < target; l++) {
    all += xpToNext(l);
    if (l < level) done += xpToNext(l);
  }
  return { level: target, xpLeft: all - done, progress: done / all };
}

/** XP for one finished match: 1st place 100, any other finish 30, leaving the match 0. */
export function matchXp(rank: number | null, exited: boolean): number {
  if (exited) return 0;
  return rank === 1 ? WIN_XP : FINISH_XP;
}

/** Coins for going from oldLevel to newLevel: 250 for every multiple of 5 reached on the way. */
export function levelRewardCoins(oldLevel: number, newLevel: number): number {
  if (!(newLevel > oldLevel)) return 0;
  const crossed = Math.floor(newLevel / LEVEL_REWARD_EVERY) - Math.floor(oldLevel / LEVEL_REWARD_EVERY);
  return Math.max(0, crossed) * LEVEL_REWARD_COINS;
}
