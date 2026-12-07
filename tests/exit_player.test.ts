import fs from 'fs';
import path from 'path';
import { Player, PlayerColor } from '../src/types/ludo';
import {
  getExitablePlayers,
  removePlayerFromMatch,
  getNextPlayerIndex,
  checkTeamUpWinner,
} from '../src/utils/gameRulesEngine';
import { getControllingPlayer } from '../src/App';

/**
 * Exit Player feature (all Pass & Play modes):
 * 3-dot menu -> "Exit Player" -> pick player (name + token color) -> Confirm removes their tokens / Back goes one step back.
 */
let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`❌ FAIL: ${name}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

const mk = (color: PlayerColor, opts: Partial<Player> = {}): Player => ({
  id: `p-${color.toLowerCase()}`,
  name: `P-${color}`,
  color,
  avatar: 'x',
  pawns: [0, 1, 2, 3].map(id => ({ id, color, step: 10 + id, isHome: false })),
  hasCaptured: false,
  consecutiveSixes: 0,
  rank: null,
  isActive: true,
  ...opts,
});
const four = (): Player[] => (['RED', 'GREEN', 'YELLOW', 'BLUE'] as PlayerColor[]).map(c => mk(c));

console.log('--- TEST SUITE: Exit Player ---');

// Exitable list
check('all 4 seated players are exitable', getExitablePlayers(four(), 'PASS_N_PLAY').length === 4);
check(
  'finished / inactive players are not exitable',
  getExitablePlayers([mk('RED', { rank: 1 }), mk('GREEN', { isActive: false }), mk('YELLOW'), mk('BLUE')], 'PASS_N_PLAY').length === 2
);

// Removing a non-active player
let r = removePlayerFromMatch(four(), 'p-yellow', 0, 'PASS_N_PLAY')!;
check('removed player becomes inactive', r.players.find(p => p.id === 'p-yellow')!.isActive === false);
check('removed player tokens are off the board (all back in yard)', r.players.find(p => p.id === 'p-yellow')!.pawns.every(pw => pw.step === -1 && !pw.isHome));
check('other players are untouched', r.players.find(p => p.id === 'p-red')!.pawns.every((pw, i) => pw.step === 10 + i));
check('turn stays with the current player', r.activePlayerIndex === 0 && !r.removedWasActive && !r.matchOver);
check('turn order skips the removed player', getNextPlayerIndex(r.players, 1, 'PASS_N_PLAY') === 3);

// Removing the active player passes the turn
r = removePlayerFromMatch(four(), 'p-red', 0, 'PASS_N_PLAY')!;
check('active player removed -> turn passes to the next player', r.removedWasActive && r.activePlayerIndex === 1 && !r.matchOver);

// Last two: removing one ends the match, survivor is rank 1
const two = [mk('RED'), mk('GREEN'), mk('YELLOW', { isActive: false }), mk('BLUE', { isActive: false })];
r = removePlayerFromMatch(two, 'p-red', 1, 'PASS_N_PLAY')!;
check('2 players -> removing one ends the match', r.matchOver);
check('survivor wins with rank 1', r.players.find(p => p.id === 'p-green')!.rank === 1);

// Finished players keep their rank when the rest leave
const withWinner = [mk('RED', { rank: 1 }), mk('GREEN'), mk('YELLOW'), mk('BLUE', { isActive: false })];
r = removePlayerFromMatch(withWinner, 'p-green', 2, 'PASS_N_PLAY')!;
check('match ends when only one unfinished player is left', r.matchOver && r.players.find(p => p.id === 'p-yellow')!.rank === 2 && r.players.find(p => p.id === 'p-red')!.rank === 1);

// Invalid removals
check('unknown player id -> null', removePlayerFromMatch(four(), 'nope', 0, 'PASS_N_PLAY') === null);
check('already removed player -> null', removePlayerFromMatch(two.map(p => p), 'p-yellow', 0, 'PASS_N_PLAY') === null);
check('finished player cannot be removed', removePlayerFromMatch(withWinner, 'p-red', 1, 'PASS_N_PLAY') === null);
check('input players array is not mutated', four().every(p => p.isActive) && (() => { const a = four(); removePlayerFromMatch(a, 'p-red', 0, 'PASS_N_PLAY'); return a.every(p => p.isActive && p.pawns[0].step === 10); })());

// Quick mode behaves like classic
r = removePlayerFromMatch(four(), 'p-blue', 0, 'QUICK_MODE')!;
check('quick mode: removal works and match continues with 3 players', !r.matchOver && r.players.filter(p => p.isActive).length === 3);

// TEAM_UP
const team = (): Player[] => [
  mk('BLUE', { team: 'TEAM_A' }),
  mk('RED', { team: 'TEAM_B' }),
  mk('GREEN', { team: 'TEAM_A' }),
  mk('YELLOW', { team: 'TEAM_B' }),
];
r = removePlayerFromMatch(team(), 'p-green', 0, 'TEAM_UP')!;
check('team up: one player leaves, match continues', !r.matchOver && r.players.filter(p => p.isActive).length === 3);
check('team up: removed partner is never chosen as controlling partner',
  getControllingPlayer(
    { ...r.players[0], pawns: r.players[0].pawns.map(pw => ({ ...pw, isHome: true, step: 56 })) },
    r.players, 'TEAM_UP').id === 'p-blue');

let t = removePlayerFromMatch(team(), 'p-green', 0, 'TEAM_UP')!;
t = removePlayerFromMatch(t.players, 'p-blue', 0, 'TEAM_UP')!;
check('team up: when a whole team has left the other team wins', t.matchOver && t.winningTeam === 1);
check('team up: winners get rank 1', t.players.filter(p => p.isActive).every(p => p.rank === 1));

const partnerDone = team().map(p => (p.id === 'p-blue' ? { ...p, pawns: p.pawns.map(pw => ({ ...pw, isHome: true, step: 56 })) } : p));
t = removePlayerFromMatch(partnerDone, 'p-green', 1, 'TEAM_UP')!;
check('team up: leaving partner does not block a team whose other player is already home', t.matchOver && t.winningTeam === 0);
check('checkTeamUpWinner ignores players who left', checkTeamUpWinner(t.players) === 'TEAM_A');

// ---- UI wiring (source level) ----
const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
const modal = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ExitPlayerModal.tsx'), 'utf8');
check('3-dot menu has an "Exit Player" entry above Exit', /<span>Exit Player<\/span>/.test(app) && app.indexOf('<span>Exit Player</span>') < app.indexOf('<span>Exit</span>'));
check('Exit Player is hidden for VS computer and when nobody can leave', /gameMode !== 'VS_COMPUTER' && exitablePlayers\.length > 1/.test(app));
check('confirm is blocked while a roll / move is animating', /isExitPlayerBusy/.test(app) && /disabled=\{isBusy\}/.test(modal));
check('modal has select step, confirm step, Back and Confirm', /'select'/.test(modal) && /'confirm'/.test(modal) && />\s*Back\s*</.test(modal) && />\s*Confirm\s*</.test(modal));
check('modal shows player name and token color name', /getPlayerColorName/.test(modal) && /player\.name/.test(modal));
check('Back in confirm step returns to select step', /setStep\('select'\)/.test(modal));

console.log(`\n🎉 All ${passed} exit-player checks passed!`);
