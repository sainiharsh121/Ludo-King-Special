import assert from 'node:assert';
import fs from 'node:fs';
import { frozenTurnsOnLanding, getLegalPawns, thawAfterTurn } from '../src/utils/gameRulesEngine';
import { GameRules, Pawn, Player } from '../src/types/ludo';

console.log('--- TEST SUITE: A frozen token misses one whole turn ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

const rules = { openOnSixOnly: true, mustCaptureToEnterHome: false } as GameRules;
const landed = (ownersTurn: boolean): Pawn[] => [
  { id: 0, color: 'RED', step: 10, isHome: false, isFrozen: true, frozenTurnsLeft: frozenTurnsOnLanding(ownersTurn) },
  { id: 1, color: 'RED', step: 20, isHome: false },
];
const canMove = (pawns: Pawn[]) =>
  getLegalPawns({ id: 'r', color: 'RED', pawns, hasCaptured: false } as unknown as Player, 3, rules).some((p: Pawn | number) => (typeof p === 'number' ? p : p.id) === 0);

let pawns = landed(true);
check(!canMove(pawns), 'frozen during the bonus roll of the landing turn');
pawns = thawAfterTurn(pawns); // the landing turn ends, with or without bonus rolls
check(pawns[0].isFrozen === true && !canMove(pawns), 'still frozen for the whole next turn, so opponents can cut it');
pawns = thawAfterTurn(pawns); // the missed turn ends
check(!pawns[0].isFrozen && canMove(pawns), 'thawed after exactly one missed turn');
check(!thawAfterTurn(landed(false))[0].isFrozen, 'moved by a finished teammate: the owner misses one turn, not two');

const app = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
check((app.match(/thawAfterTurn\(p\.pawns\)/g) ?? []).length === 2, 'both ways a turn can end use the same countdown');

const hud = fs.readFileSync(new URL('../src/components/SnakePlayerHUD.tsx', import.meta.url), 'utf8');
check(/<span className="flex h-3 [^"]*">\s*\{frozen/.test(hud), 'Snakes & Ladders: the status line keeps its height, so the snowflake cannot move the board');
