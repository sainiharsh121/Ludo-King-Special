import assert from 'node:assert';
import { createAwardGuard } from '../src/utils/awardOnce';

console.log('--- TEST SUITE: Award once per match ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

const guard = createAwardGuard();
check(guard('m1') === true, 'the first game over of a match is awarded');
check(guard('m1') === false, 'the same match is not awarded twice');
check(guard('m2') === true, 'a new match is awarded');
check(createAwardGuard()('m1') === true, 'each guard keeps its own list');


// ---- Seat P1 defaults to the profile name ----
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
const { firstSeatName } = await import('../src/utils/ownerSeat');
const { ADMIN_PROFILE_STORAGE_KEY } = await import('../src/utils/customSettings');
check(firstSeatName(undefined) === 'Admin', 'no saved name: P1 is the default profile name');
store.set(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify({ name: 'Harsh', avatar: '🦁', photo: null }));
check(firstSeatName('Player 1') === 'Harsh' && firstSeatName('  ') === 'Harsh', 'untouched default or blank P1 becomes the profile name');
check(firstSeatName('Ravi') === 'Ravi', 'a name the player typed is kept');

// ---- Renaming the profile after a setup saved seat 1 (review finding 1) ----
const { seatNameForSave } = await import('../src/utils/ownerSeat');
store.set(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify({ name: 'Admin', avatar: '🦁', photo: null }));
const savedSeat1 = seatNameForSave(firstSeatName(undefined));
check(savedSeat1 === '', 'seat 1 showing the profile name is saved blank');
store.set(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify({ name: 'Harsh', avatar: '🦁', photo: null }));
check(firstSeatName(savedSeat1) === 'Harsh', 'after renaming the profile, seat 1 loads the new name');
check(firstSeatName('Admin') === 'Harsh', 'an old saved default "Admin" also follows the profile');
check(seatNameForSave('Ravi') === 'Ravi', 'a typed seat-1 name is saved as typed');

console.log('\n🎉 All award-once checks passed!');
