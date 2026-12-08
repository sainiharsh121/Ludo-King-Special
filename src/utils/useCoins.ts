import { useCallback, useState } from 'react';
import { addCoins, loadCoins, saveCoins, spendCoins } from './coins';

/** The app-wide coin balance. Starts at 0, is saved on the device. */
export function useCoins() {
  const [coins, setCoins] = useState<number>(() => loadCoins());

  const add = useCallback((amount: number) => {
    setCoins(prev => {
      const next = addCoins(prev, amount);
      saveCoins(next);
      return next;
    });
  }, []);

  /** Returns false (and changes nothing) when there are not enough coins. */
  const spend = useCallback((amount: number): boolean => {
    const result = spendCoins(coins, amount);
    if (!result.ok) return false;
    saveCoins(result.balance);
    setCoins(result.balance);
    return true;
  }, [coins]);

  return { coins, addCoins: add, spendCoins: spend };
}
