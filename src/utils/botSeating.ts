import { PlayerColor } from '../types/ludo';

/**
 * Board seats: RED top-left, GREEN top-right, BLUE bottom-left, YELLOW bottom-right.
 * Turns go clockwise starting at YELLOW (Y -> B -> R -> G).
 */
export const CLOCKWISE_FROM_YELLOW: PlayerColor[] = ['YELLOW', 'BLUE', 'RED', 'GREEN'];

/**
 * Seats for a match that has at least one computer player. The first human always sits bottom-right (YELLOW).
 * Humans take opposite corners and so do the bots, so in turn order they alternate where they can:
 *  - 1 human + 1 bot:   human YELLOW (bottom-right), bot RED (top-left)
 *  - 2 humans + 1 bot:  humans YELLOW + RED, bot BLUE         -> player, bot, player
 *  - 1 human + 2 bots:  human YELLOW, bots BLUE + GREEN       -> player, bot, bot
 *  - 2 humans + 2 bots: humans YELLOW + RED, bots BLUE + GREEN -> player, bot, player, bot
 *  - 1 human + 3 bots:  human YELLOW, bots BLUE, RED, GREEN
 *  - 3 humans + 1 bot:  humans YELLOW, BLUE, RED, bot GREEN
 */
export function getBotMatchSeats(playerCount: number, botCount: number): { humans: PlayerColor[]; bots: PlayerColor[] } {
  const humans = playerCount - botCount;
  if (playerCount === 2) return { humans: ['YELLOW'], bots: ['RED'] };
  if (playerCount === 3) {
    return humans >= 2
      ? { humans: ['YELLOW', 'RED'], bots: ['BLUE'] }
      : { humans: ['YELLOW'], bots: ['BLUE', 'GREEN'] };
  }
  if (humans === 1) return { humans: ['YELLOW'], bots: ['BLUE', 'RED', 'GREEN'] };
  if (humans === 2) return { humans: ['YELLOW', 'RED'], bots: ['BLUE', 'GREEN'] };
  return { humans: ['YELLOW', 'BLUE', 'RED'], bots: ['GREEN'] };
}

/** "Bot" when there is a single computer player, otherwise "Bot 1", "Bot 2", "Bot 3" (botIndex is 0-based). */
export const getBotName = (botIndex: number, botCount: number): string =>
  botCount <= 1 ? 'Bot' : `Bot ${botIndex + 1}`;
