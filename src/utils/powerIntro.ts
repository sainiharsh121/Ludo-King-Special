/** The one-time intro of the three board powers on the home page. */
export const POWER_INTRO_STORAGE_KEY = 'ludo_power_intro_seen';

/** Also kept in memory, so a phone with full storage does not show the intro on every visit to the lobby. */
let seenThisRun = false;

export function isPowerIntroSeen(): boolean {
  if (seenThisRun) return true;
  try {
    return localStorage.getItem(POWER_INTRO_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markPowerIntroSeen(): void {
  seenThisRun = true;
  try {
    localStorage.setItem(POWER_INTRO_STORAGE_KEY, 'true');
  } catch {}
}

interface Size { width: number; height: number }
/** Centre and radius of the lit circle around the power. */
export interface Spot { x: number; y: number; r: number }
export type CardSide = 'above' | 'below' | 'left' | 'right';

const EDGE = 10;
const GAP = 14;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/**
 * Puts the card next to the power without covering it: on the preferred side if it fits there, else on the other
 * one, else beside it (phone held sideways). `arrow` is how far along the card's edge the pointer sits.
 */
export function placeCard(spot: Spot, card: Size, screen: Size, prefer: 'above' | 'below') {
  const reach = spot.r + GAP;
  const fits: Record<CardSide, boolean> = {
    above: spot.y - reach - card.height >= EDGE,
    below: spot.y + reach + card.height <= screen.height - EDGE,
    left: spot.x - reach - card.width >= EDGE,
    right: spot.x + reach + card.width <= screen.width - EDGE,
  };
  const order: CardSide[] = [prefer, prefer === 'above' ? 'below' : 'above', 'right', 'left'];
  const side = order.find(s => fits[s]) ?? prefer;
  const vertical = side === 'above' || side === 'below';
  const left = vertical
    ? clamp(spot.x - card.width / 2, EDGE, screen.width - card.width - EDGE)
    : side === 'right' ? spot.x + reach : spot.x - reach - card.width;
  const top = vertical
    ? clamp(side === 'above' ? spot.y - reach - card.height : spot.y + reach, EDGE, screen.height - card.height - EDGE)
    : clamp(spot.y - card.height / 2, EDGE, screen.height - card.height - EDGE);
  const arrow = vertical ? clamp(spot.x - left, 24, card.width - 24) : clamp(spot.y - top, 24, card.height - 24);
  return { side, left, top, arrow };
}
