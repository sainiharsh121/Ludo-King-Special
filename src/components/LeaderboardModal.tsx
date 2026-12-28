import React, { useMemo } from 'react';
import { Trophy } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { getLeaderboard } from '../utils/playerStats';

interface LeaderboardModalProps {
  open: boolean;
  ownerName: string;
  onClose: () => void;
}

/** Players who have played on this phone, ranked by XP. No online data. */
export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ open, ownerName, onClose }) => {
  const rows = useMemo(() => (open ? getLeaderboard(ownerName) : []), [open, ownerName]);
  return (
    <BottomSheet open={open} onClose={onClose} title="Leaderboard" subtitle="Players on this phone">
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <Trophy className="w-8 h-8 text-[var(--ui-arcade-g2)] opacity-80" aria-hidden="true" />
          <p className="text-sm font-bold text-ink/80">Play a match to get on the board</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-1.5" aria-label="Players by level">
          {rows.map((row, i) => (
            <li
              key={`${row.isOwner ? 'owner' : row.name}-${i}`}
              className={`flex items-center gap-3 h-12 px-3 rounded-xl border ${
                row.isOwner ? 'border-amber-300/60 light:border-amber-600/60 bg-ink/15' : 'border-ink/10 bg-ink/5'
              }`}
            >
              <span
                className={`w-6 text-center text-sm font-black tabular-nums ${i === 0 ? 'text-gold' : 'text-ink/60'}`}
              >
                {i + 1}
              </span>
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-ink/10 text-sm font-black uppercase" aria-hidden="true">
                {row.name.trim().charAt(0) || '?'}
              </span>
              <span className="flex-1 min-w-0 truncate text-sm font-extrabold">
                {row.name}
                {row.isOwner && <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider text-gold">You</span>}
              </span>
              <span className="px-2 h-6 flex items-center rounded-full bg-ink/10 text-xs font-black tabular-nums text-gold">
                Lv {row.level}
              </span>
            </li>
          ))}
        </ol>
      )}
    </BottomSheet>
  );
};
