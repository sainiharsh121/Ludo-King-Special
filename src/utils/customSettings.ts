import { GameRules, PawnUnlockRule, SafeZoneMode } from '../types/ludo';
import { MAX_HAZARD_COUNT } from './boardCoordinates';

/**
 * Settings screen persistence:
 *  - Custom Rules (pawn unlock roll, hop speed, freeze / red jump / yellow jump power, ...)
 *  - Admin profile (the owner of the phone: name + profile picture)
 */

export const CUSTOM_RULES_STORAGE_KEY = 'ludo_custom_rules';
export const ADMIN_PROFILE_STORAGE_KEY = 'ludo_admin_profile';

/** Hop speeds shown in the Custom Rules screen (ms per hop). 0.75x is slower than normal. */
export const HOP_SPEED_OPTIONS = [
  { label: '0.75x', ms: 333, hint: 'Relaxed (slower hops)' },
  { label: '1x', ms: 250, hint: 'Normal (smooth hops)' },
  { label: '2x Turbo', ms: 50, hint: 'Turbo Fast (quick matches)' },
] as const;

export const UNLOCK_OPTIONS: { rule: PawnUnlockRule; label: string; hint: string }[] = [
  { rule: 'SIX', label: '6 Only', hint: 'Roll a 6 to open a token from the base' },
  { rule: 'ONE_OR_SIX', label: '1 or 6', hint: 'Roll a 1 or a 6 to open a token (Fast Start)' },
  { rule: 'FIVE', label: '5 Only', hint: 'Roll a 5 to open a token from the base' },
  { rule: 'ONE', label: '1 Only', hint: 'Roll a 1 to open a token from the base' },
];

/** The Classic rule set: what "Reset to Classic" restores. */
export const DEFAULT_CUSTOM_RULES: GameRules = {
  openOnSixOnly: true,
  pawnUnlock: 'SIX',
  mustCaptureToEnterHome: false,
  threeSixesForfeit: true,
  bonusOnCapture: true,
  bonusOnHomeReach: true,
  safeZoneMode: 'standard',
  pawnSpeedMs: 250,
  autoMoveSingleLegal: true,
  freezeStarsEnabled: true,
  freezeStarCount: 4,
  redJumpEnabled: true,
  redJumpCount: 2,
  yellowJumpEnabled: true,
  yellowJumpCount: 2,
};

/** Rule keys the Custom Rules screen controls (everything else comes from the match setup). */
const CUSTOM_RULE_KEYS = [
  'openOnSixOnly',
  'pawnUnlock',
  'mustCaptureToEnterHome',
  'threeSixesForfeit',
  'safeZoneMode',
  'pawnSpeedMs',
  'freezeStarsEnabled',
  'freezeStarCount',
  'redJumpEnabled',
  'redJumpCount',
  'yellowJumpEnabled',
  'yellowJumpCount',
] as const satisfies readonly (keyof GameRules)[];

const clampCount = (value: unknown, fallback: number): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(0, Math.min(MAX_HAZARD_COUNT, n));
};

const UNLOCK_RULES: PawnUnlockRule[] = ['SIX', 'ONE_OR_SIX', 'FIVE', 'ONE'];
const SAFE_MODES: SafeZoneMode[] = ['standard', 'exits_only', 'none'];

/** Keep stored / edited rules valid: counts 0..10, known unlock rule, legacy openOnSixOnly in sync. */
export function normalizeCustomRules(raw: Partial<GameRules>): Partial<GameRules> {
  const out: Partial<GameRules> = { ...raw };
  if (out.pawnUnlock !== undefined) {
    if (!UNLOCK_RULES.includes(out.pawnUnlock)) out.pawnUnlock = 'SIX';
    out.openOnSixOnly = out.pawnUnlock === 'SIX';
  }
  if (out.safeZoneMode !== undefined && !SAFE_MODES.includes(out.safeZoneMode)) out.safeZoneMode = 'standard';
  if (out.freezeStarCount !== undefined) out.freezeStarCount = clampCount(out.freezeStarCount, 4);
  if (out.redJumpCount !== undefined) out.redJumpCount = clampCount(out.redJumpCount, 2);
  if (out.yellowJumpCount !== undefined) out.yellowJumpCount = clampCount(out.yellowJumpCount, 2);
  if (out.pawnSpeedMs !== undefined && !(out.pawnSpeedMs > 0)) out.pawnSpeedMs = 250;
  // Normal speed moved from 230 to 250 ms (and 0.75x from 307 to 333): carry old saved choices over
  if (out.pawnSpeedMs === 230) out.pawnSpeedMs = 250;
  if (out.pawnSpeedMs === 307) out.pawnSpeedMs = 333;
  return out;
}

/** Saved Custom Rules, or null when the player never changed anything (match setup defaults apply). */
export function loadCustomRules(): Partial<GameRules> | null {
  try {
    const raw = localStorage.getItem(CUSTOM_RULES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return normalizeCustomRules({ ...DEFAULT_CUSTOM_RULES, ...parsed });
    }
  } catch {}
  return null;
}

export function saveCustomRules(rules: Partial<GameRules>): void {
  try {
    const picked: Record<string, unknown> = {};
    for (const key of CUSTOM_RULE_KEYS) {
      if (rules[key] !== undefined) picked[key] = rules[key];
    }
    localStorage.setItem(CUSTOM_RULES_STORAGE_KEY, JSON.stringify(normalizeCustomRules(picked as Partial<GameRules>)));
  } catch {}
}

export function clearCustomRules(): void {
  try {
    localStorage.removeItem(CUSTOM_RULES_STORAGE_KEY);
  } catch {}
}

/** Match setup rules + the player's saved Custom Rules (custom values win for the keys it controls). */
export function applyCustomRules(base: GameRules, custom: Partial<GameRules> | null | undefined): GameRules {
  if (!custom) return base;
  const merged: GameRules = { ...base };
  const normalized = normalizeCustomRules(custom);
  for (const key of CUSTOM_RULE_KEYS) {
    if (normalized[key] !== undefined) {
      (merged as unknown as Record<string, unknown>)[key] = normalized[key];
    }
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Admin profile (owner of the phone)
// ---------------------------------------------------------------------------

export interface AdminProfile {
  name: string;
  /** Emoji avatar, used when there is no photo */
  avatar: string;
  /** Uploaded picture as a small data URL (null = use the emoji avatar) */
  photo: string | null;
}

export const PROFILE_AVATARS = ['🦁', '🐯', '🦅', '🐉', '👑', '⚡', '🤖', '🐼', '🦊', '🐺'];
export const DEFAULT_ADMIN_PROFILE: AdminProfile = { name: 'Admin', avatar: '🦁', photo: null };
export const ADMIN_NAME_MAX_LENGTH = 14;

export function loadAdminProfile(): AdminProfile {
  try {
    const raw = localStorage.getItem(ADMIN_PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        name: typeof p?.name === 'string' && p.name.trim() ? p.name.slice(0, ADMIN_NAME_MAX_LENGTH) : DEFAULT_ADMIN_PROFILE.name,
        avatar: typeof p?.avatar === 'string' && p.avatar ? p.avatar : DEFAULT_ADMIN_PROFILE.avatar,
        photo: typeof p?.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : null,
      };
    }
  } catch {}
  return { ...DEFAULT_ADMIN_PROFILE };
}

export function saveAdminProfile(profile: AdminProfile): void {
  try {
    localStorage.setItem(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}
