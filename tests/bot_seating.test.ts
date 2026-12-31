import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { CLOCKWISE_FROM_YELLOW, getBotMatchSeats, getBotName } from '../src/utils/botSeating';
import { PlayerColor } from '../src/types/ludo';

console.log('--- TEST SUITE: Bot seats and names ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };
const opposite: Record<PlayerColor, PlayerColor> = { YELLOW: 'RED', RED: 'YELLOW', BLUE: 'GREEN', GREEN: 'BLUE' };
/** human/bot pattern in turn order (clockwise from YELLOW) */
const order = (n: number, b: number) => {
  const { humans, bots } = getBotMatchSeats(n, b);
  return CLOCKWISE_FROM_YELLOW.filter(c => humans.includes(c) || bots.includes(c)).map(c => (humans.includes(c) ? 'P' : 'B')).join('');
};

check(getBotName(0, 1) === 'Bot', 'a single computer player is named "Bot"');
check(getBotName(0, 3) === 'Bot 1' && getBotName(1, 3) === 'Bot 2' && getBotName(2, 3) === 'Bot 3', 'several bots are named Bot 1, Bot 2, Bot 3');

const s21 = getBotMatchSeats(2, 1);
check(s21.humans[0] === 'YELLOW' && s21.bots[0] === 'RED', '1 player + 1 bot: player bottom-right, bot top-left');

for (const [n, b] of [[2, 1], [3, 1], [3, 2], [4, 1], [4, 2], [4, 3]]) {
  const { humans, bots } = getBotMatchSeats(n, b);
  const all = [...humans, ...bots];
  assert.ok(humans.length === n - b && bots.length === b && new Set(all).size === n, `${n}P/${b} bots: one distinct seat each`);
  assert.ok(humans[0] === 'YELLOW', `${n}P/${b} bots: first player bottom-right`);
}
check(true, 'every bot match gives each player a distinct seat and the first player sits bottom-right');

const s42 = getBotMatchSeats(4, 2);
check(s42.humans[1] === opposite[s42.humans[0]] && s42.bots[1] === opposite[s42.bots[0]], '2 players + 2 bots: players opposite each other, bots opposite each other');
check(order(4, 2) === 'PBPB', '2 players + 2 bots in turn order: player, bot, player, bot');
const s32 = getBotMatchSeats(3, 1);
check(s32.humans[1] === opposite[s32.humans[0]] && order(3, 1) === 'PBP', '2 players + 1 bot: players opposite, turn order player, bot, player');
const s31 = getBotMatchSeats(3, 2);
check(s31.bots[1] === opposite[s31.bots[0]], '1 player + 2 bots: the bots sit opposite each other');

const setup = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PassNPlayClassicSetupScreen.tsx'), 'utf8');
check(setup.includes('getBotMatchSeats(playerCount, botCount)') && setup.includes('botCount > 0 ? getBotMatchSeats'), 'the setup screen uses these seats whenever there is a bot (Vs Computer and Pass & Play)');
const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
check(app.includes("allowBots={gameMode !== 'PASS_N_PLAY'}") && setup.includes('allowBots ? savedBotCount : 0') && setup.includes('{allowBots && <div>'), 'Pass & Play Classic has no computer players, even when a count is remembered from Vs Computer');
check(setup.includes('getBotName(idx - humanCount, botCount)') && setup.includes('readOnly={isBot}'), 'bot names are automatic and not editable');
