/**
 * Daily spin (no React): the prizes, their chances, and one free spin per calendar day.
 * The day is saved before the prize is given, so closing the app can never repeat a spin.
 */
export type SpinSegment = { kind: 'coins' | 'xp' | 'avatar'; amount: number; chance: number };
export type SpinPrize = { kind: 'coins' | 'xp'; amount: number } | { kind: 'avatar'; avatar: string };

/** Clockwise from the top. `chance` is in percent and adds up to 100. */
export const SPIN_SEGMENTS: readonly SpinSegment[] = [
  { kind: 'coins', amount: 10, chance: 24 },
  { kind: 'xp', amount: 10, chance: 16 },
  { kind: 'coins', amount: 25, chance: 20 },
  { kind: 'avatar', amount: 0, chance: 6 },
  { kind: 'coins', amount: 50, chance: 12 },
  { kind: 'xp', amount: 20, chance: 12 },
  { kind: 'coins', amount: 100, chance: 4 },
  { kind: 'xp', amount: 50, chance: 6 },
];
/** The avatar slice pays this when there is no locked avatar left to win. */
export const NO_AVATAR_XP = 25;
export const SPIN_STORAGE_KEY = 'ludo_daily_spin';
export const SLICE_DEG = 360 / SPIN_SEGMENTS.length;

type Random = () => number;

export function pickSegment(random: Random = Math.random): number {
  let left = random() * 100;
  for (let i = 0; i < SPIN_SEGMENTS.length; i++) {
    left -= SPIN_SEGMENTS[i].chance;
    if (left < 0) return i;
  }
  return SPIN_SEGMENTS.length - 1;
}

export function prizeOf(index: number, lockedAvatars: readonly string[], random: Random = Math.random): SpinPrize {
  const { kind, amount } = SPIN_SEGMENTS[index];
  if (kind !== 'avatar') return { kind, amount };
  if (lockedAvatars.length === 0) return { kind: 'xp', amount: NO_AVATAR_XP };
  return { kind: 'avatar', avatar: lockedAvatars[Math.floor(random() * lockedAvatars.length)] };
}

export function prizeLabel(prize: SpinPrize): string {
  if (prize.kind === 'avatar') return `avatar ${prize.avatar}`;
  return `${prize.amount} ${prize.kind === 'xp' ? 'XP' : 'coins'}`;
}

type SavedSpin = { day: string; label: string };

/** Local calendar day; the text sorts in date order. */
export const dayOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function loadSpin(): SavedSpin | null {
  try {
    const p = JSON.parse(localStorage.getItem(SPIN_STORAGE_KEY) ?? 'null');
    return typeof p?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.day) ? { day: p.day, label: String(p.label ?? '') } : null;
  } catch {
    return null;
  }
}

/** Ready when today is after the last spin day, so turning the phone's date back does not help. */
export function isSpinReady(now: Date): boolean {
  const last = loadSpin();
  return !last || dayOf(now) > last.day;
}

/** Midnight after the last spin, or null when a spin is ready. */
export function nextSpinAt(now: Date): Date | null {
  const last = loadSpin();
  if (!last || dayOf(now) > last.day) return null;
  const [y, m, d] = last.day.split('-').map(Number);
  return new Date(y, m - 1, d + 1);
}

export function todaysPrizeLabel(now: Date): string | null {
  const last = loadSpin();
  return last && last.day === dayOf(now) ? last.label : null;
}

/** Uses today's spin. Null when it is already used, or when it cannot be saved on the phone. */
export function spinOnce(
  now: Date,
  lockedAvatars: readonly string[],
  random: Random = Math.random,
): { index: number; prize: SpinPrize } | null {
  if (!isSpinReady(now)) return null;
  const index = pickSegment(random);
  const prize = prizeOf(index, lockedAvatars, random);
  try {
    localStorage.setItem(SPIN_STORAGE_KEY, JSON.stringify({ day: dayOf(now), label: prizeLabel(prize) }));
  } catch {
    return null;
  }
  return { index, prize };
}

/** "5h 13m 05s"; rounds up so the last moment reads "1s". */
export function timeUntil(target: Date, now: Date): string {
  const total = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h === 0 && m === 0) return `${s}s`;
  const seconds = `${String(s).padStart(2, '0')}s`;
  return h > 0 ? `${h}h ${m}m ${seconds}` : `${m}m ${seconds}`;
}

const PUSH = 0.1; // part of the spin in which the wheel is pushed up to full speed
const DRAG = 1.7; // how the speed fades after the push: higher = a longer slow finish
const PUSH_AREA = PUSH / 2;
const COAST_AREA = (1 - PUSH) / (DRAG + 1);

/** How far the wheel has turned (0..1) at time t (0..1): a short push, then it slows down evenly to a stop. */
export function spinProgress(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const area = t < PUSH
    ? (t * t) / (2 * PUSH)
    : PUSH_AREA + COAST_AREA * (1 - ((1 - t) / (1 - PUSH)) ** (DRAG + 1));
  return area / (PUSH_AREA + COAST_AREA);
}

/** Times (0..1) at which a line between two slices passes the pointer, so each tick matches what is seen. */
export function tickTimes(from: number, to: number): number[] {
  const times: number[] = [];
  const first = Math.floor((from - SLICE_DEG / 2) / SLICE_DEG) + 1;
  for (let k = first; k * SLICE_DEG + SLICE_DEG / 2 < to; k++) {
    const goal = (k * SLICE_DEG + SLICE_DEG / 2 - from) / (to - from);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (spinProgress(mid) < goal) lo = mid;
      else hi = mid;
    }
    times.push(hi);
  }
  return times;
}

/** New wheel rotation (degrees) that turns at least 5 times and stops with `index` under the top pointer. */
export function landingRotation(from: number, index: number, random: Random = Math.random): number {
  const jitter = (random() - 0.5) * SLICE_DEG * 0.7; // never right on a line between two slices
  const target = (((-index * SLICE_DEG + jitter) % 360) + 360) % 360;
  const base = from + 5 * 360;
  return base + ((((target - base) % 360) + 360) % 360);
}
