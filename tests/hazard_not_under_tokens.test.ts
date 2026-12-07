import {
  generateRandomHazardIndices,
  getOccupiedTrackIndices,
  processHazardRespawns,
} from '../src/utils/boardCoordinates';

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`❌ FAILED: ${name}`);
    process.exit(1);
  }
  passed++;
}

const pawn = (step: number, extra: Partial<{ isHome: boolean; inHomeCorridor: boolean }> = {}) => ({
  step, isHome: false, ...extra,
});

// 1. Occupied cells: only tokens on the shared running track count (global index = colour offset + step)
const occ = getOccupiedTrackIndices([
  { color: 'RED', pawns: [pawn(5), pawn(-1), pawn(53, { inHomeCorridor: true }), pawn(56, { isHome: true })] },
  { color: 'GREEN', pawns: [pawn(0), pawn(40)] }, // 13, 53 % 52 = 1
]);
check('occupied: red token on step 5 -> cell 5', occ.includes(5));
check('occupied: green start (offset 13) -> cell 13', occ.includes(13));
check('occupied: green step 40 wraps to cell 1', occ.includes(1));
check('occupied: yard / corridor / home tokens are ignored', occ.length === 3);

// 2. Powers are never respawned or relocated onto an occupied cell
const occupied = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20];
for (let n = 0; n < 500; n++) {
  const past = Date.now() - 1000;
  const r = processHazardRespawns(
    {
      freezeStarIndices: [],
      jumpIconIndices: [],
      jumpIconIndex: null,
      freezeStarRespawnTimes: [past, past, past, past],
      jumpIconRespawnTimes: [past, past, past, past],
      jumpIconRespawnTime: past,
    },
    Date.now(),
    occupied
  );
  const placed = [...r.nextState.freezeStarIndices, ...r.nextState.jumpIconIndices];
  check('respawn: never placed under a token', !placed.some(i => occupied.includes(i)));
  const moved = generateRandomHazardIndices(4, occupied);
  check('relocation: never placed under a token', !moved.some(i => occupied.includes(i)));
}

console.log(`✅ hazard_not_under_tokens: ${passed} checks passed`);
