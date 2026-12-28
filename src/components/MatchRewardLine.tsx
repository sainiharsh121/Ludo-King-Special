import React from 'react';
import { Flame } from 'lucide-react';
import { MatchReward, PAID_MATCHES_PER_DAY } from '../utils/rewards';
import { CoinIcon } from './CoinIcon';

/** Coins of the finished match, on the result screens. Nothing when the phone's owner did not play. */
export const MatchRewardLine: React.FC<{ reward: MatchReward | null }> = ({ reward }) => {
  if (!reward) return null;
  const { matchCoins, streak, streakCoins, limitReached } = reward;
  const coins = matchCoins + streakCoins;
  return (
    <div className="w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-black text-ink" role="status">
      {coins > 0 && (
        <span className="flex items-center gap-1 tabular-nums text-gold">
          <CoinIcon className="w-6 h-6" />+{coins} coins
        </span>
      )}
      {streak > 0 && (
        <span className="flex items-center gap-1 tabular-nums">
          <Flame className="w-4 h-4 text-gold" fill="currentColor" aria-hidden="true" />
          {streak === 1 ? '1 win' : `${streak} wins in a row`}
        </span>
      )}
      {limitReached && <span className="text-xs font-bold text-ink/75">Match coins are for {PAID_MATCHES_PER_DAY} matches a day</span>}
    </div>
  );
};
