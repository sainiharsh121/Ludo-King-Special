import React, { useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { BoardTheme } from '../types/ludo';
import { THEME_PRICES, isThemeOwned } from '../utils/themeShop';
import { formatCoins } from '../utils/coins';
import { soundEngine } from '../utils/soundEngine';
import { CoinIcon } from './CoinIcon';

export type BuyThemeResult = 'ok' | 'owned' | 'not-enough';

/** Board base colour per theme, used for the small preview. */
const SWATCH_BASE: Record<BoardTheme, string> = {
  classic: 'bg-white border-slate-300', // mode-fixed: colours of the board itself
  wood: 'bg-amber-900 border-amber-700',
  royal: 'bg-indigo-950 border-indigo-600',
  neon: 'bg-slate-950 border-cyan-400',
};

/** Tiny board preview: the theme's base with the four player corners. */
export const ThemeSwatch: React.FC<{ theme: BoardTheme; className?: string }> = ({ theme, className = 'w-9 h-9' }) => (
  <span className={`relative grid grid-cols-2 gap-[2px] p-[3px] rounded-md border ${SWATCH_BASE[theme]} ${className}`} aria-hidden="true">
    <span className="rounded-[2px] bg-[var(--accent-yellow)]" />
    <span className="rounded-[2px] bg-[var(--seat-purple-tint)]" />
    <span className="rounded-[2px] bg-[var(--seat-red)]" />
    <span className="rounded-[2px] bg-[var(--track-cell)]" />
  </span>
);

interface ThemePickerProps {
  themes: { id: BoardTheme; name: string }[];
  currentTheme: BoardTheme;
  coins: number;
  /** Called with an owned theme the player picked. */
  onSelect: (theme: BoardTheme) => void;
  /** Spends coins and unlocks; the picker selects the theme on 'ok'. */
  onBuyTheme: (theme: BoardTheme) => BuyThemeResult;
  onToast: (message: string) => void;
  focusRing?: string;
}

/** Grid of board themes: owned ones select at once, locked ones show their price and ask before buying. */
export const ThemePicker: React.FC<ThemePickerProps> = ({ themes, currentTheme, coins, onSelect, onBuyTheme, onToast, focusRing = '' }) => {
  const [pending, setPending] = useState<BoardTheme | null>(null);
  const [, setVersion] = useState(0);
  const pendingTheme = themes.find(t => t.id === pending);
  const short = !!pendingTheme && coins < THEME_PRICES[pendingTheme.id];

  const choose = (id: BoardTheme, name: string) => {
    soundEngine.playButtonClick();
    if (isThemeOwned(id)) {
      setPending(null);
      onSelect(id);
      onToast(`Theme: ${name}`);
    } else {
      setPending(id);
    }
  };

  const confirmBuy = () => {
    if (!pendingTheme) return;
    soundEngine.playButtonClick();
    const result = onBuyTheme(pendingTheme.id);
    if (result === 'ok' || result === 'owned') {
      setVersion(v => v + 1);
      setPending(null);
      onSelect(pendingTheme.id);
      onToast(`${pendingTheme.name} unlocked`);
    } else {
      onToast(`Need ${formatCoins(THEME_PRICES[pendingTheme.id] - coins)} more coins`);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Board theme" className="grid grid-cols-2 gap-2">
        {themes.map(t => {
          const owned = isThemeOwned(t.id);
          const active = t.id === currentTheme;
          const selected = t.id === pending;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={owned ? t.name : `${t.name}, locked, ${formatCoins(THEME_PRICES[t.id])} coins`}
              onClick={() => choose(t.id, t.name)}
              className={`relative flex flex-col items-center gap-1.5 py-3 rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${focusRing} ${
                active || selected
                  ? 'border-[var(--ui-arcade-g2)] bg-ink/15'
                  : 'border-ink/15 bg-ink/5 hover:bg-ink/10'
              }`}
            >
              <span className="relative">
                <ThemeSwatch theme={t.id} className={`w-10 h-10 ${owned ? '' : 'opacity-50'}`} />
                {!owned && (
                  <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                    <Lock className="w-4 h-4 text-[var(--text-light)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                  </span>
                )}
              </span>
              <span className="text-xs font-bold">{t.name}</span>
              {owned ? (
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 light:text-ink/65">{active ? 'In use' : 'Owned'}</span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-black tabular-nums text-gold">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {formatCoins(THEME_PRICES[t.id])}
                </span>
              )}
              {active && (
                <span className="absolute top-1.5 right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-[var(--ui-arcade-g2)] text-[var(--text-dark)]" aria-hidden="true">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {pendingTheme && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl border border-ink/15 bg-ink/5" role="group" aria-label="Confirm purchase">
          <p className="flex-1 text-xs font-bold leading-snug">
            Unlock {pendingTheme.name} for {formatCoins(THEME_PRICES[pendingTheme.id])} coins?
            {short ? (
              <span className="block text-[11px] font-black text-gold" role="status">
                Need {formatCoins(THEME_PRICES[pendingTheme.id] - coins)} more coins
              </span>
            ) : (
              <span className="block text-[10px] font-semibold text-ink/50 light:text-ink/65">You have {formatCoins(coins)}</span>
            )}
          </p>
          <button
            type="button"
            onClick={() => setPending(null)}
            className={`h-9 px-3 rounded-lg text-xs font-bold bg-ink/10 hover:bg-ink/15 cursor-pointer transition ${focusRing}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmBuy}
            disabled={short}
            className={`h-9 px-4 rounded-lg text-xs font-black text-[var(--ui-arcade-shadow)] cursor-pointer active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
            style={{ backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-g1), var(--ui-arcade-g2))' }}
          >
            Buy
          </button>
        </div>
      )}
    </div>
  );
};
