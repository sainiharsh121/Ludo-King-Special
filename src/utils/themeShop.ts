/**
 * Board themes bought with coins. Classic is always owned; the rest are saved on the phone.
 */
import { BoardTheme } from '../types/ludo';
import { spendCoins } from './coins';

export const THEME_PRICES: Record<BoardTheme, number> = { classic: 0, wood: 2500, royal: 6000, neon: 12000 };
export const OWNED_THEMES_STORAGE_KEY = 'ludo_owned_themes';

const isTheme = (v: unknown): v is BoardTheme => typeof v === 'string' && v in THEME_PRICES;

export function loadOwnedThemes(): BoardTheme[] {
  const owned = new Set<BoardTheme>(['classic']);
  try {
    const parsed = JSON.parse(localStorage.getItem(OWNED_THEMES_STORAGE_KEY) ?? '[]');
    if (Array.isArray(parsed)) parsed.filter(isTheme).forEach(t => owned.add(t));
  } catch {}
  return [...owned];
}

export function isThemeOwned(theme: BoardTheme): boolean {
  return loadOwnedThemes().includes(theme);
}

export function markThemeOwned(theme: BoardTheme): void {
  const owned = new Set(loadOwnedThemes());
  owned.add(theme);
  try {
    localStorage.setItem(OWNED_THEMES_STORAGE_KEY, JSON.stringify([...owned]));
  } catch {}
}

/** Buy with `balance` coins; on success saves ownership. The caller saves the returned balance. */
export function buyTheme(theme: BoardTheme, balance: number): { ok: boolean; balance: number; reason?: 'owned' | 'not-enough' } {
  if (isThemeOwned(theme)) return { ok: false, balance, reason: 'owned' };
  const result = spendCoins(balance, THEME_PRICES[theme]);
  if (!result.ok) return { ok: false, balance: result.balance, reason: 'not-enough' };
  markThemeOwned(theme);
  return { ok: true, balance: result.balance };
}

export const SELECTED_THEME_STORAGE_KEY = 'ludo_board_theme';

/** The board theme chosen last time; falls back to Classic when it is unknown or not owned. */
export function loadSelectedTheme(): BoardTheme {
  try {
    const saved = localStorage.getItem(SELECTED_THEME_STORAGE_KEY);
    return isTheme(saved) && isThemeOwned(saved) ? saved : 'classic';
  } catch {
    return 'classic';
  }
}

export function saveSelectedTheme(theme: BoardTheme): void {
  try {
    localStorage.setItem(SELECTED_THEME_STORAGE_KEY, theme);
  } catch {}
}
