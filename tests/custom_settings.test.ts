import fs from 'fs';
import path from 'path';
import { GameRules, Player } from '../src/types/ludo';
import { canPawnMove, calculateMoveOutcome, getUnlockRolls } from '../src/utils/gameRulesEngine';
import {
  getHazardLimits,
  generateInitialHazards,
  processHazardRespawns,
  initializeHazardState,
  stepToGlobalIndex,
} from '../src/utils/boardCoordinates';
import {
  applyCustomRules,
  normalizeCustomRules,
  saveCustomRules,
  loadCustomRules,
  clearCustomRules,
  saveAdminProfile,
  loadAdminProfile,
  HOP_SPEED_OPTIONS,
  DEFAULT_CUSTOM_RULES,
} from '../src/utils/customSettings';

/**
 * Settings screen: profile / admin / sound, and Custom Rules
 * (pawn unlock roll, 0.75x hop speed, Freeze / Red Jump / Yellow Jump power on-off + count 0..10).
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

// minimal localStorage for node
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

console.log('--- TEST SUITE: Settings & Custom Rules ---');

// ---------------- pawn unlock ----------------
const base: GameRules = { ...DEFAULT_CUSTOM_RULES };
const yardPlayer = {
  id: 'p', name: 'P', color: 'RED', avatar: 'x', hasCaptured: false, consecutiveSixes: 0, rank: null, isActive: true,
  pawns: [0, 1, 2, 3].map(id => ({ id, color: 'RED' as const, step: -1, isHome: false })),
} as Player;
const opens = (rules: Partial<GameRules>) =>
  [1, 2, 3, 4, 5, 6].filter(r => canPawnMove(yardPlayer, yardPlayer.pawns[0], r, { ...base, ...rules } as GameRules));

check('6 Only opens only on a 6', JSON.stringify(opens({ pawnUnlock: 'SIX' })) === '[6]');
check('1 or 6 opens on 1 and 6', JSON.stringify(opens({ pawnUnlock: 'ONE_OR_SIX' })) === '[1,6]');
check('5 Only opens only on a 5', JSON.stringify(opens({ pawnUnlock: 'FIVE' })) === '[5]');
check('1 Only opens only on a 1', JSON.stringify(opens({ pawnUnlock: 'ONE' })) === '[1]');
check('legacy openOnSixOnly=true still means 6 only', JSON.stringify(getUnlockRolls({ openOnSixOnly: true })) === '[6]');
check('legacy openOnSixOnly=false still means 1 or 6', JSON.stringify(getUnlockRolls({ openOnSixOnly: false })) === '[1,6]');
check('pawnUnlock wins over the legacy flag', JSON.stringify(getUnlockRolls({ openOnSixOnly: true, pawnUnlock: 'FIVE' })) === '[5]');

// ---------------- hop speed ----------------
const speeds = HOP_SPEED_OPTIONS.map(o => o.ms);
check('hop speed options: 0.75x (slower), 1x normal, 2x turbo', speeds.includes(250) && speeds.includes(50) && speeds.some(ms => ms > 250));
check('0.75x speed = 250ms / 0.75 (~333ms)', HOP_SPEED_OPTIONS.find(o => o.label === '0.75x')!.ms === Math.round(250 / 0.75));
check('old saved normal speed 230ms is carried over to 250ms', normalizeCustomRules({ pawnSpeedMs: 230 }).pawnSpeedMs === 250);

// ---------------- hazard limits ----------------
check('defaults: 4 freeze, 2 red, 2 yellow', JSON.stringify(getHazardLimits({})) === JSON.stringify({ freeze: 4, red: 2, yellow: 2 }));
check('disabled power counts as 0', JSON.stringify(getHazardLimits({ freezeStarsEnabled: false, redJumpEnabled: false })) === JSON.stringify({ freeze: 0, red: 0, yellow: 2 }));
check('counts are clamped to 0..10', JSON.stringify(getHazardLimits({ freezeStarCount: 99, redJumpCount: -3, yellowJumpCount: 7 })) === JSON.stringify({ freeze: 10, red: 0, yellow: 7 }));
check('legacy jumpIconEnabled=false switches both jump kinds off', getHazardLimits({ jumpIconEnabled: false }).red === 0 && getHazardLimits({ jumpIconEnabled: false }).yellow === 0);

for (const limits of [{ freeze: 10, red: 10, yellow: 10 }, { freeze: 0, red: 0, yellow: 0 }, { freeze: 3, red: 1, yellow: 6 }, { freeze: 0, red: 5, yellow: 0 }]) {
  const h = generateInitialHazards(limits);
  const all = [...h.freezeStarIndices, ...h.jumpIconIndices];
  check(
    `initial hazards ${JSON.stringify(limits)}: exact counts, no overlap`,
    h.freezeStarIndices.length === limits.freeze &&
      h.jumpIconIndices.length === limits.red + limits.yellow &&
      (h.dualJumpIndices ?? []).length === limits.red &&
      new Set(all).size === all.length &&
      (h.dualJumpIndices ?? []).every(i => h.jumpIconIndices.includes(i))
  );
}
check('default initializeHazardState is unchanged (4 freeze, 4 jump, 2 red)', (() => {
  const h = initializeHazardState(null);
  return h.freezeStarIndices.length === 4 && h.jumpIconIndices.length === 4 && (h.dualJumpIndices ?? []).length === 2;
})());
check('old saves without a dual list: first 2 jump icons are red', (() => {
  const h = initializeHazardState({ freezeStarIndices: [1], jumpIconIndices: [5, 6, 7] });
  return JSON.stringify(h.dualJumpIndices) === '[5,6]';
})());

// respawns respect the limits and the red / yellow split
const now = 1_000_000;
const respawn = processHazardRespawns(
  {
    freezeStarIndices: [], jumpIconIndex: 5, jumpIconIndices: [5], dualJumpIndices: [5],
    freezeStarRespawnTimes: [], jumpIconRespawnTime: null, jumpIconRespawnTimes: [now - 1, now - 1, now - 1, now - 1, now - 1],
  },
  now, [], { freeze: 0, red: 2, yellow: 2 }
);
check('respawn fills up to red+yellow icons and no more', respawn.nextState.jumpIconIndices.length === 4);
check('respawn restores the red / yellow split (2 + 2)', (respawn.nextState.dualJumpIndices ?? []).length === 2);
check('leftover respawn timers are kept when the board is full', respawn.nextState.jumpIconRespawnTimes.length === 2);
const noJumps = processHazardRespawns(
  { freezeStarIndices: [], jumpIconIndex: null, jumpIconIndices: [], dualJumpIndices: [], freezeStarRespawnTimes: [now - 1], jumpIconRespawnTime: null, jumpIconRespawnTimes: [now - 1] },
  now, [], { freeze: 0, red: 0, yellow: 0 }
);
check('with everything switched off nothing respawns', noJumps.nextState.jumpIconIndices.length === 0 && noJumps.nextState.freezeStarIndices.length === 0);

// ---------------- red vs yellow jump behaviour ----------------
const runner = {
  id: 'r', name: 'R', color: 'RED', avatar: 'x', hasCaptured: false, consecutiveSixes: 0, rank: null, isActive: true,
  pawns: [{ id: 0, color: 'RED' as const, step: 10, isHome: false, inHomeCorridor: false }],
} as unknown as Player;
const landing = stepToGlobalIndex('RED', 13)!;
const dirs = (jumps: number[], dual: number[]) => {
  const out: number[] = [];
  for (let i = 0; i < 400; i++) {
    const o = calculateMoveOutcome([runner], runner, 0, 3, base, [], jumps, dual);
    out.push(o.jumpSteps ?? 0);
  }
  return out;
};
const yellowOnly = dirs([landing], []);
const redOnly = dirs([landing], [landing]);
check('Yellow jump only ever jumps forward (+1..+5)', yellowOnly.every(v => v >= 1 && v <= 5));
check('Red jump jumps forward AND backward (1..5)', redOnly.some(v => v < 0) && redOnly.some(v => v > 0) && redOnly.every(v => Math.abs(v) >= 1 && Math.abs(v) <= 5));
check('first icon in the list is no longer automatically red once a dual list is given', dirs([landing, 7], [7]).every(v => v >= 1));

// ---------------- saved custom rules ----------------
check('nothing saved -> null (match setup defaults apply)', loadCustomRules() === null);
saveCustomRules({ ...DEFAULT_CUSTOM_RULES, pawnUnlock: 'FIVE', pawnSpeedMs: 333, freezeStarsEnabled: false, redJumpCount: 10, yellowJumpCount: 0 });
const loaded = loadCustomRules()!;
check('custom rules survive a reload', loaded.pawnUnlock === 'FIVE' && loaded.pawnSpeedMs === 333 && loaded.freezeStarsEnabled === false && loaded.redJumpCount === 10 && loaded.yellowJumpCount === 0);
check('legacy openOnSixOnly flag is kept in sync', loaded.openOnSixOnly === false && normalizeCustomRules({ pawnUnlock: 'SIX' }).openOnSixOnly === true);
const merged = applyCustomRules({ ...base, pawnUnlock: 'SIX', pawnSpeedMs: 250, bonusOnCapture: true, friendlyKill: true }, loaded);
check('saved rules override the setup defaults but keep unrelated rules', merged.pawnUnlock === 'FIVE' && merged.pawnSpeedMs === 333 && merged.friendlyKill === true && merged.bonusOnCapture === true);
check('no saved rules -> setup rules are untouched', applyCustomRules(base, null) === base);
check('counts above 10 / below 0 are clamped when saved', normalizeCustomRules({ freezeStarCount: 50, redJumpCount: -4 }).freezeStarCount === 10 && normalizeCustomRules({ redJumpCount: -4 }).redJumpCount === 0);
clearCustomRules();
check('Reset to Classic clears the saved rules', loadCustomRules() === null);

// ---------------- admin profile ----------------
check('default admin profile', loadAdminProfile().name === 'Admin' && loadAdminProfile().photo === null);
saveAdminProfile({ name: 'Harsh', avatar: '🐉', photo: 'data:image/jpeg;base64,AAAA' });
const prof = loadAdminProfile();
check('admin name, avatar and photo are remembered', prof.name === 'Harsh' && prof.avatar === '🐉' && prof.photo === 'data:image/jpeg;base64,AAAA');
store.set('ludo_admin_profile', JSON.stringify({ name: 'x', avatar: 'y', photo: 'http://evil/x.png' }));
check('only data:image photos are accepted from storage', loadAdminProfile().photo === null);

// ---------------- UI wiring (source level) ----------------
const modal = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SetupModal.tsx'), 'utf8');
const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
const board = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LudoBoard.tsx'), 'utf8');
check('settings header uses /ludo_logo.svg (the old favicon.svg is gone)', modal.includes('/ludo_logo.svg') && !modal.includes('/favicon.svg'));
check('"Pass & Play Edition" subtitle is removed from the settings header', !/Pass\s*&\s*Play\s*Edition/i.test(modal));
check('"Players Setup" tab is replaced by a Settings tab', !/Players Setup/.test(modal) && /<Settings className="w-3\.5 h-3\.5" \/> Settings/.test(modal));
check('Settings tab: profile picture + change photo + admin name + sound', /Profile Picture/.test(modal) && /Change Photo/.test(modal) && /Player Name/.test(modal) && /aria-label="Sound"/.test(modal));
check('no ADMIN badge and no "owner of this phone" text next to the player name', !/>\s*ADMIN\s*</.test(modal) && !/owner of this phone/i.test(modal) && !/The owner/.test(modal));
check('close (X) button sits above the LUDO heading so it can be clicked', /aria-label="Close settings"/.test(modal) && /absolute top-3 right-3 z-10/.test(modal));
check('Custom Rules: unlock / hop speed options come from the shared lists', /UNLOCK_OPTIONS\.map/.test(modal) && /HOP_SPEED_OPTIONS\.map/.test(modal));
check('Custom Rules: freeze, red jump and yellow jump each have on/off and a 0..10 stepper', (modal.match(/<CountStepper/g) || []).length === 3 && (modal.match(/<OnOffButton/g) || []).length === 3);
check('stepper stops at 0 and at 10', /value <= 0/.test(modal) && /value >= MAX_HAZARD_COUNT/.test(modal));
check('App starts every match with the saved custom rules and sized hazards', /applyCustomRules\(newRules, loadCustomRules\(\)\)/.test(app) && /generateInitialHazards\(getHazardLimits\(matchRules\)\)/.test(app));
check('App passes the red-jump list to the board and the move engine', /dualJumpIndices=\{dualJumpIndices\}/.test(app) && /jumpIconIndices,\s*dualJumpIndices\s*\)/.test(app));
check('board colours a jump icon red only when it is in the dual list', /dualJumpIndices\.includes\(trackIdx\)/.test(board));

console.log(`\n🎉 All ${passed} settings checks passed!`);
