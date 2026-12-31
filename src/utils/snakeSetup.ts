import { BoardTheme, TokenId } from '../types/ludo';
import { firstSeatName, seatNameForSave } from './ownerSeat';
import { NINE_TOKEN_COLORS } from '../components/TokenPreviewSVG';

/**
 * Setup logic for the Snakes & Ladders setup page (snake_page_1):
 * token style, 2-4 players, and one distinct token colour per player.
 * Pure functions + localStorage helpers so the page itself stays a thin view.
 */

export type SnakePlayerCount = 2 | 3 | 4;

export interface SnakeSetup {
  token: TokenId;
  playerCount: SnakePlayerCount;
  hexes: string[];
  /** Names for player slots 1..4 (only the first `playerCount` are used). */
  names: string[];
}

export const SNAKE_STORAGE_KEYS = {
  token: 'ludo_snake_token',
  playerCount: 'ludo_snake_playercount',
  hexes: 'ludo_snake_hexes',
  names: 'ludo_snake_names',
} as const;

export const SNAKE_TOKENS: { id: TokenId; name: string }[] = [
  { id: 'pin', name: 'GPS Pin' },
  { id: 'thermometer', name: 'Thermometer' },
  { id: 'trophy', name: 'Trophy' },
  { id: 'disc', name: 'Star Disc' },
  { id: 'hammer', name: 'Thunder Hammer' },
  { id: 'top', name: 'Spinning Top' },
  { id: 'ninja', name: 'Cool Ninja' },
];

export const SNAKE_THEMES: { id: BoardTheme; name: string }[] = [
  { id: 'classic', name: 'Classic Ludo' },
  { id: 'wood', name: 'Nature Forest' },
  { id: 'royal', name: 'Egypt Pharaoh' },
  { id: 'neon', name: 'Cyber Neon' },
];

const PALETTE: string[] = NINE_TOKEN_COLORS.map(c => c.hex);

export const defaultHexes = (count: number): string[] => PALETTE.slice(0, count);

/** Trims to `count`, or tops up with the first palette colours not yet used. */
export function resizeHexes(prev: string[], count: number): string[] {
  if (prev.length >= count) return prev.slice(0, count);
  const next = [...prev];
  for (const hex of PALETTE) {
    if (next.length >= count) break;
    if (!next.includes(hex)) next.push(hex);
  }
  return next;
}

/**
 * Tap on a colour: un-pick it if chosen; add it while below quota;
 * otherwise replace the active player's colour and advance the active slot.
 */
export function pickColor(
  hexes: string[],
  hex: string,
  count: number,
  activeSlot: number
): { hexes: string[]; activeSlot: number } {
  const existing = hexes.indexOf(hex);
  if (existing !== -1) {
    return { hexes: hexes.filter(h => h !== hex), activeSlot: existing < count ? existing : activeSlot };
  }
  if (hexes.length < count) {
    return { hexes: [...hexes, hex], activeSlot: hexes.length };
  }
  const next = [...hexes];
  next[Math.min(activeSlot, count - 1)] = hex;
  return { hexes: next, activeSlot: (activeSlot + 1) % count };
}

/** Random distinct colours for `count` players (Fisher-Yates over the palette). */
export function shuffleHexes(count: number, random: () => number = Math.random): string[] {
  const pool = [...PALETTE];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** Swaps the colours of Player 1 and Player 2. */
export function swapFirstTwo(hexes: string[]): string[] {
  if (hexes.length < 2) return hexes;
  const next = [...hexes];
  [next[0], next[1]] = [next[1], next[0]];
  return next;
}

export const MAX_NAME_LENGTH = 14;

export const defaultNames = (): string[] => [1, 2, 3, 4].map(n => `Player ${n}`);

export function setName(names: string[], index: number, value: string): string[] {
  const next = [...names];
  next[index] = value.slice(0, MAX_NAME_LENGTH);
  return next;
}

/** The name to show for a player: what was typed, or "Player N" when blank. */
export const playerName = (names: string[], index: number): string =>
  names[index]?.trim() || `Player ${index + 1}`;

export const isSetupComplete = (hexes: string[], count: number): boolean => hexes.length === count;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function loadSnakeSetup(): SnakeSetup {
  const token = SNAKE_TOKENS.find(t => t.id === read(SNAKE_STORAGE_KEYS.token))?.id ?? 'pin';

  const rawCount = Number(read(SNAKE_STORAGE_KEYS.playerCount));
  const playerCount: SnakePlayerCount = rawCount === 3 || rawCount === 4 ? rawCount : 2;

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(read(SNAKE_STORAGE_KEYS.hexes) ?? 'null');
  } catch {
    parsed = null;
  }
  const clean: string[] = [];
  if (Array.isArray(parsed)) {
    for (const h of parsed) {
      if (typeof h === 'string' && PALETTE.includes(h) && !clean.includes(h)) clean.push(h);
    }
  }

  let rawNames: unknown = null;
  try {
    rawNames = JSON.parse(read(SNAKE_STORAGE_KEYS.names) ?? 'null');
  } catch {
    rawNames = null;
  }
  const names = defaultNames().map((fallback, i) => {
    const n = Array.isArray(rawNames) ? rawNames[i] : undefined;
    const name = typeof n === 'string' ? n.slice(0, MAX_NAME_LENGTH) : fallback;
    return i === 0 ? firstSeatName(name).slice(0, MAX_NAME_LENGTH) : name;
  });

  return { token, playerCount, hexes: resizeHexes(clean.slice(0, playerCount), playerCount), names };
}

export function saveSnakeSetup(setup: SnakeSetup): void {
  try {
    localStorage.setItem(SNAKE_STORAGE_KEYS.token, setup.token);
    localStorage.setItem(SNAKE_STORAGE_KEYS.playerCount, String(setup.playerCount));
    localStorage.setItem(SNAKE_STORAGE_KEYS.hexes, JSON.stringify(setup.hexes));
    localStorage.setItem(SNAKE_STORAGE_KEYS.names, JSON.stringify(setup.names.map((n, i) => (i === 0 ? seatNameForSave(n) : n))));
  } catch {
    /* storage unavailable: the page still works for this session */
  }
}
