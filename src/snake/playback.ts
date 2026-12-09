import { SnakeEvent } from './types';

/**
 * Turns the events of one roll (from the engine) into the steps the game screen plays one after another:
 * token hops, ladder climbs, snake slides and short messages. Pure, so the order can be tested.
 */

export type PlayStep =
  /** Hop through each square of `path` in order. `backward` is used for the rewind sound. */
  | { type: 'hop'; seat: number; path: number[]; backward: boolean }
  /** One long glide to `to` (ladder up or snake down). */
  | { type: 'slide'; seat: number; to: number; kind: 'ladder' | 'snake' }
  /** The token appears on square 1. */
  | { type: 'enter'; seat: number }
  /** The seat's token leaves the board (Exit Player, or sent back to the start by three 6s). */
  | { type: 'remove'; seat: number }
  | { type: 'freeze'; seat: number }
  | { type: 'toast'; text: string; tone: 'info' | 'good' | 'bad' }
  | { type: 'headsMoved' };

/**
 * Squares a token visits going from `from` to `to`. A normal move runs forward; with `bounce` a move that
 * ends below where it started means the token hit square 100 and came back.
 */
export function squarePath(from: number, to: number, bounce = false): number[] {
  const path: number[] = [];
  if (to >= from) {
    for (let n = from + 1; n <= to; n++) path.push(n);
    return path;
  }
  if (bounce) {
    for (let n = from + 1; n <= 100; n++) path.push(n);
    for (let n = 99; n >= to; n--) path.push(n);
    return path;
  }
  for (let n = from - 1; n >= to; n--) path.push(n);
  return path;
}

export function buildPlayback(events: SnakeEvent[], names: string[]): PlayStep[] {
  const name = (seat: number): string => names[seat] ?? `Player ${seat + 1}`;
  const steps: PlayStep[] = [];

  for (const e of events) {
    switch (e.type) {
      case 'enter':
        steps.push({ type: 'enter', seat: e.seat });
        steps.push({ type: 'toast', text: `${name(e.seat)} enters the board`, tone: 'good' });
        break;
      case 'move':
        steps.push({ type: 'hop', seat: e.seat, path: squarePath(e.from, e.to, true), backward: false });
        break;
      case 'ladder':
        steps.push({ type: 'toast', text: `Ladder! ${name(e.seat)} climbs to ${e.to}`, tone: 'good' });
        steps.push({ type: 'slide', seat: e.seat, to: e.to, kind: 'ladder' });
        break;
      case 'snake':
        steps.push({ type: 'toast', text: `Snake! ${name(e.seat)} slides down to ${e.to}`, tone: 'bad' });
        steps.push({ type: 'slide', seat: e.seat, to: e.to, kind: 'snake' });
        break;
      case 'freeze':
        steps.push({ type: 'freeze', seat: e.seat });
        steps.push({ type: 'toast', text: `${name(e.seat)} is frozen and skips the next turn`, tone: 'bad' });
        break;
      case 'redJump':
        steps.push({ type: 'toast', text: `Red Jump! ${name(e.seat)} ${e.steps > 0 ? `+${e.steps}` : e.steps}`, tone: e.steps > 0 ? 'good' : 'bad' });
        steps.push({ type: 'hop', seat: e.seat, path: squarePath(e.from, e.to), backward: e.to < e.from });
        break;
      case 'blocked':
        steps.push({
          type: 'toast',
          text:
            e.reason === 'overshoot' ? `${name(e.seat)} needs the exact number to finish`
            : e.reason === 'need-one' ? `${name(e.seat)} needs a 1 to start`
            : 'Red Jump cancelled (it would pass 100)',
          tone: 'info',
        });
        break;
      case 'threeSixes':
        steps.push({
          type: 'toast',
          text: e.result === 'backToStart' ? `Three 6s! ${name(e.seat)} goes back to the start` : `Three 6s! ${name(e.seat)}'s turn is void`,
          tone: 'bad',
        });
        if (e.result === 'backToStart') steps.push({ type: 'remove', seat: e.seat });
        break;
      case 'extraTurn':
        steps.push({ type: 'toast', text: `${name(e.seat)} rolls again`, tone: 'good' });
        break;
      case 'skip':
        steps.push({ type: 'toast', text: `${name(e.seat)} is frozen: this turn is lost`, tone: 'info' });
        break;
      case 'win':
        steps.push({ type: 'toast', text: `${name(e.seat)} reached 100!`, tone: 'good' });
        break;
      case 'left':
        steps.push({ type: 'remove', seat: e.seat });
        steps.push({ type: 'toast', text: `${name(e.seat)} left the game`, tone: 'info' });
        break;
      case 'headsMoved':
        steps.push({ type: 'headsMoved' });
        steps.push({ type: 'toast', text: 'The snakes moved!', tone: 'bad' });
        break;
      default:
        break; // 'turn' and 'gameOver' need no animation
    }
  }
  return steps;
}
