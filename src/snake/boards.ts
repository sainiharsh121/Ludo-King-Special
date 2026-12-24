import { BoardLayout, SnakeBoardId } from './types';

/**
 * The three boards of the Snakes & Ladders mode (chosen on snake_page_2).
 * Snakes are written head -> tail, ladders base -> top.
 * Every layout passes `validateBoard` (checked by tests/snake_board.test.ts).
 */

export const SNAKE_BOARDS: BoardLayout[] = [
  {
    id: 'moving',
    name: 'Moving Snakes',
    blurb: 'Snake heads slide along their row. Freeze and Red Jump powers.',
    snakes: [
      { head: 96, tail: 75 },
      { head: 93, tail: 68 },
      { head: 98, tail: 72 },
      { head: 77, tail: 49 },
      { head: 58, tail: 36 },
      { head: 53, tail: 27 },
      { head: 34, tail: 12 },
      { head: 24, tail: 6 },
    ],
    ladders: [
      { base: 2, top: 23 },
      { base: 9, top: 31 },
      { base: 14, top: 45 },
      { base: 38, top: 59 },
      { base: 47, top: 84 },
      { base: 65, top: 91 },
    ],
    freeze: [17, 44, 83],
    redJump: [29, 62],
    movingSnakes: true,
  },
  {
    id: 'classic',
    name: 'Classic',
    blurb: 'Fixed snakes and ladders. No powers.',
    snakes: [
      { head: 99, tail: 41 },
      { head: 97, tail: 73 },
      { head: 87, tail: 63 },
      { head: 64, tail: 38 },
      { head: 56, tail: 15 },
      { head: 49, tail: 11 },
      { head: 46, tail: 25 },
      { head: 16, tail: 6 },
    ],
    ladders: [
      { base: 3, top: 22 },
      { base: 5, top: 48 },
      { base: 20, top: 39 },
      { base: 27, top: 55 },
      { base: 34, top: 54 },
      { base: 51, top: 67 },
      { base: 71, top: 92 },
      { base: 80, top: 95 },
    ],
    freeze: [],
    redJump: [],
    movingSnakes: false,
  },
  {
    id: 'pit',
    name: 'Snake Pit',
    blurb: 'Twelve snakes, more danger. Freeze and Red Jump powers.',
    snakes: [
      { head: 89, tail: 61 },
      { head: 86, tail: 64 },
      { head: 83, tail: 52 },
      { head: 68, tail: 47 },
      { head: 65, tail: 44 },
      { head: 62, tail: 23 },
      { head: 48, tail: 29 },
      { head: 45, tail: 26 },
      { head: 42, tail: 7 },
      { head: 19, tail: 5 },
      { head: 96, tail: 2 },
      { head: 14, tail: 3 },
    ],
    ladders: [
      { base: 4, top: 37 },
      { base: 12, top: 50 },
      { base: 22, top: 60 },
      { base: 40, top: 78 },
      { base: 55, top: 90 },
      { base: 67, top: 94 },
    ],
    freeze: [31, 57, 76],
    redJump: [25, 73, 88],
    movingSnakes: true,
  },
];

export const getBoard = (id: SnakeBoardId): BoardLayout =>
  SNAKE_BOARDS.find(b => b.id === id) ?? SNAKE_BOARDS[0];

export const SNAKE_BOARD_STORAGE_KEY = 'ludo_snake_board';

export function loadSnakeBoardId(): SnakeBoardId {
  try {
    const saved = localStorage.getItem(SNAKE_BOARD_STORAGE_KEY);
    const found = SNAKE_BOARDS.find(b => b.id === saved);
    if (found) return found.id;
  } catch {
    /* storage unavailable: fall through to the default */
  }
  return 'moving';
}

export function saveSnakeBoardId(id: SnakeBoardId): void {
  try {
    localStorage.setItem(SNAKE_BOARD_STORAGE_KEY, id);
  } catch {
    /* storage unavailable: the choice just is not remembered */
  }
}
