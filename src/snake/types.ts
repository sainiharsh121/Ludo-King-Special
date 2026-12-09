/** Shared types for the Snakes & Ladders engine (pure TypeScript, no UI). */

export type SnakeBoardId = 'moving' | 'classic' | 'pit';

export interface Snake {
  head: number;
  tail: number;
}

export interface Ladder {
  base: number;
  top: number;
}

export interface BoardLayout {
  id: SnakeBoardId;
  name: string;
  blurb: string;
  snakes: Snake[];
  ladders: Ladder[];
  /** Freeze squares: the player who lands here skips their next turn. */
  freeze: number[];
  /** Red Jump squares: random 1-5 steps, forward or backward. */
  redJump: number[];
  /** true: every snake head moves within its own row every N rounds. */
  movingSnakes: boolean;
}

/** Random source injected into the engine. The result of `createPRNG()` satisfies it. */
export interface SnakeRng {
  next(): number;
  range(min: number, max: number): number;
  pick<T>(array: T[]): T;
  d6(): number;
}

export interface SnakeRules {
  finish: 'exact' | 'bounce';
  extraTurnOnSix: boolean;
  /** Exact-finish mode only: a 6 that cannot move (overshoot) still earns the extra roll. */
  extraTurnOnOvershootSix: boolean;
  threeSixes: 'void' | 'backToStart';
  needOneToStart: boolean;
  endPolicy: 'firstWinner' | 'playToEnd';
  /** Snake heads move after every player completes this many moves (1-10, default 10). */
  headMoveEveryRounds: number;
  freezeEnabled: boolean;
  redJumpEnabled: boolean;
}

/** What happened during one roll, in order, so the UI can animate it later. */
export type SnakeEvent =
  | { type: 'move'; seat: number; from: number; to: number }
  | { type: 'ladder'; seat: number; from: number; to: number }
  | { type: 'snake'; seat: number; from: number; to: number }
  | { type: 'blocked'; seat: number; reason: 'overshoot' | 'need-one' | 'jump-cancelled' }
  | { type: 'win'; seat: number; rank: number }
  | { type: 'turn'; from: number; to: number }
  | { type: 'freeze'; seat: number }
  /** `steps` is the rolled jump, negative when backward; `to` is where the token really ended up. */
  | { type: 'redJump'; seat: number; from: number; to: number; steps: number }
  | { type: 'extraTurn'; seat: number }
  | { type: 'threeSixes'; seat: number; result: 'void' | 'backToStart' }
  | { type: 'enter'; seat: number }
  | { type: 'skip'; seat: number }
  /** Exit Player: this seat left the match. */
  | { type: 'left'; seat: number }
  | { type: 'headsMoved'; moves: { tail: number; from: number; to: number }[] }
  | { type: 'gameOver' };
