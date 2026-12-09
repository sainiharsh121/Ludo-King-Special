import { SnakeRules } from './types';

/**
 * Snakes & Ladders rule settings, stored separately from the Ludo custom rules.
 * Every field is validated on its own, so one bad saved value never discards the others.
 */

export const SNAKE_RULES_STORAGE_KEY = 'ludo_snake_rules_v2';

export const DEFAULT_SNAKE_RULES: SnakeRules = {
  finish: 'exact',
  extraTurnOnSix: false,
  extraTurnOnOvershootSix: false,
  threeSixes: 'void',
  needOneToStart: true,
  endPolicy: 'firstWinner',
  headMoveEveryRounds: 10,
  freezeEnabled: true,
  redJumpEnabled: true,
};

const MIN_ROUNDS = 1;
const MAX_ROUNDS = 10;

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

export function normalizeSnakeRules(raw: unknown): SnakeRules {
  const d = DEFAULT_SNAKE_RULES;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ...d };
  const r = raw as Record<string, unknown>;

  const rounds = typeof r.headMoveEveryRounds === 'number' && Number.isFinite(r.headMoveEveryRounds)
    ? Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, Math.round(r.headMoveEveryRounds)))
    : d.headMoveEveryRounds;

  return {
    finish: oneOf(r.finish, ['exact', 'bounce'] as const, d.finish),
    extraTurnOnSix: bool(r.extraTurnOnSix, d.extraTurnOnSix),
    extraTurnOnOvershootSix: bool(r.extraTurnOnOvershootSix, d.extraTurnOnOvershootSix),
    threeSixes: oneOf(r.threeSixes, ['void', 'backToStart'] as const, d.threeSixes),
    needOneToStart: bool(r.needOneToStart, d.needOneToStart),
    endPolicy: oneOf(r.endPolicy, ['firstWinner', 'playToEnd'] as const, d.endPolicy),
    headMoveEveryRounds: rounds,
    freezeEnabled: bool(r.freezeEnabled, d.freezeEnabled),
    redJumpEnabled: bool(r.redJumpEnabled, d.redJumpEnabled),
  };
}

export function loadSnakeRules(): SnakeRules {
  try {
    const text = localStorage.getItem(SNAKE_RULES_STORAGE_KEY);
    if (text) return normalizeSnakeRules(JSON.parse(text));
  } catch {
    /* invalid JSON or storage unavailable: use the defaults */
  }
  return { ...DEFAULT_SNAKE_RULES };
}

export function saveSnakeRules(rules: SnakeRules): void {
  try {
    localStorage.setItem(SNAKE_RULES_STORAGE_KEY, JSON.stringify(normalizeSnakeRules(rules)));
  } catch {
    /* storage unavailable: the rules just are not remembered */
  }
}

export function resetSnakeRules(): SnakeRules {
  try {
    localStorage.removeItem(SNAKE_RULES_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_SNAKE_RULES };
}
