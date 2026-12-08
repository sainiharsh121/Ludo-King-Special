/**
 * Coin balance (pure helpers, no React).
 *
 * The balance starts at 0 and is saved on the device. There is no way to earn or
 * spend coins yet: when one is added later it only needs to call addCoins/spendCoins
 * through the useCoins() hook, and the lobby header already shows the live balance.
 */
export const COINS_STORAGE_KEY = 'ludo_coins';
export const STARTING_COINS = 0;
export const MAX_COINS = 999_999_999;

/** Any stored / incoming value -> a whole number between 0 and MAX_COINS. */
export function sanitizeCoins(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return STARTING_COINS;
  return Math.min(MAX_COINS, Math.max(0, Math.floor(n)));
}

export function loadCoins(): number {
  try {
    const raw = localStorage.getItem(COINS_STORAGE_KEY);
    return raw === null ? STARTING_COINS : sanitizeCoins(raw);
  } catch {
    return STARTING_COINS;
  }
}

export function saveCoins(balance: number): void {
  try {
    localStorage.setItem(COINS_STORAGE_KEY, String(sanitizeCoins(balance)));
  } catch {}
}

/** New balance after adding `amount` (ignores zero / negative / invalid amounts). */
export function addCoins(balance: number, amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return sanitizeCoins(balance);
  return sanitizeCoins(sanitizeCoins(balance) + Math.floor(amount));
}

/** Spend `amount`: fails (balance unchanged) when there are not enough coins. */
export function spendCoins(balance: number, amount: number): { ok: boolean; balance: number } {
  const current = sanitizeCoins(balance);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, balance: current };
  const cost = Math.floor(amount);
  if (cost > current) return { ok: false, balance: current };
  return { ok: true, balance: current - cost };
}

/** 12345 -> "12,345" */
export function formatCoins(balance: number): string {
  return sanitizeCoins(balance).toLocaleString('en-US');
}
