import { BoardLayout } from './types';

/**
 * Board geometry: square 1 is bottom-left, 10 bottom-right, 11 above 10, 100 top-left.
 * Rows are numbered from the bottom (row 0 = squares 1-10).
 */

export const rowOfSquare = (n: number): number => Math.floor((n - 1) / 10);

export function squareToCell(n: number): { row: number; col: number } {
  const row = rowOfSquare(n);
  const offset = (n - 1) % 10;
  return { row, col: row % 2 === 0 ? offset : 9 - offset };
}

export function cellToSquare(row: number, col: number): number {
  return row * 10 + (row % 2 === 0 ? col : 9 - col) + 1;
}

const isSquare = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 100;

/**
 * Returns a list of problems (empty = the board is valid).
 * Every special square (snake heads/tails, ladder bases/tops, power squares) must be unique,
 * so no square can end one jump and start another and a jump can never chain.
 */
export function validateBoard(layout: BoardLayout): string[] {
  const errors: string[] = [];
  const seen = new Map<number, string>();

  const claim = (n: number, label: string) => {
    if (!isSquare(n)) {
      errors.push(`${label}: ${String(n)} is not a square number from 1 to 100`);
      return;
    }
    const other = seen.get(n);
    if (other) errors.push(`square ${n} is used twice (${other} and ${label})`);
    else seen.set(n, label);
  };

  for (const s of layout.snakes) {
    const label = `snake ${s.head}->${s.tail}`;
    claim(s.head, `${label} head`);
    claim(s.tail, `${label} tail`);
    if (isSquare(s.head) && isSquare(s.tail)) {
      if (s.head > 99) errors.push(`${label}: the head cannot be on 100`);
      if (s.head <= s.tail) errors.push(`${label}: the head must be above the tail`);
      else if (rowOfSquare(s.head) <= rowOfSquare(s.tail)) errors.push(`${label}: head and tail must be in different rows`);
    }
  }

  for (const l of layout.ladders) {
    const label = `ladder ${l.base}->${l.top}`;
    claim(l.base, `${label} base`);
    claim(l.top, `${label} top`);
    if (isSquare(l.base) && isSquare(l.top)) {
      if (l.base < 2) errors.push(`${label}: the base cannot be on square 1`);
      if (l.base >= l.top) errors.push(`${label}: the base must be below the top`);
    }
  }

  for (const [kind, squares] of [['freeze', layout.freeze], ['red jump', layout.redJump]] as const) {
    for (const p of squares) {
      claim(p, `${kind} square`);
      if (isSquare(p) && (p < 2 || p > 99)) errors.push(`${kind} square ${p} cannot be on 1 or 100`);
    }
  }

  return errors;
}
