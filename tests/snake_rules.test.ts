let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) { console.error(`❌ FAIL: ${name}`); process.exit(1); }
  console.log(`✅ PASS: ${name}`);
  passed++;
}

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};

import {
  SNAKE_RULES_STORAGE_KEY, DEFAULT_SNAKE_RULES, normalizeSnakeRules, loadSnakeRules, saveSnakeRules, resetSnakeRules,
} from '../src/snake/rules';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('--- TEST SUITE: snake rules config ---');

check('defaults match the design', same(DEFAULT_SNAKE_RULES, {
  finish: 'exact', extraTurnOnSix: false, extraTurnOnOvershootSix: false, threeSixes: 'void', needOneToStart: true,
  endPolicy: 'firstWinner', headMoveEveryRounds: 10, freezeEnabled: true, redJumpEnabled: true,
}));
check('the storage key is ludo_snake_rules_v2', SNAKE_RULES_STORAGE_KEY === 'ludo_snake_rules_v2');

store.clear();
check('empty storage gives the defaults', same(loadSnakeRules(), DEFAULT_SNAKE_RULES));

{
  const custom = { ...DEFAULT_SNAKE_RULES, finish: 'bounce' as const, headMoveEveryRounds: 4, needOneToStart: true };
  saveSnakeRules(custom);
  check('save then load round-trips', same(loadSnakeRules(), custom));
  check('rules are saved under ludo_snake_rules_v2 only (Ludo custom rules untouched)', store.has('ludo_snake_rules_v2') && !store.has('ludo_custom_rules'));
}

// Review focus 5: corrupted saved data
store.set(SNAKE_RULES_STORAGE_KEY, '{bad json');
check('invalid JSON falls back to the defaults', same(loadSnakeRules(), DEFAULT_SNAKE_RULES));

store.set(SNAKE_RULES_STORAGE_KEY, JSON.stringify({ finish: 'sideways', extraTurnOnSix: 'yes', headMoveEveryRounds: 99, threeSixes: 'backToStart' }));
{
  const r = loadSnakeRules();
  check('bad fields fall back one by one, good fields are kept, round count is clamped to 10',
    r.finish === 'exact' && r.extraTurnOnSix === false && r.headMoveEveryRounds === 10 && r.threeSixes === 'backToStart' && r.endPolicy === 'firstWinner');
}

check('round count 0 becomes 1, 3.6 becomes 4, text becomes the default 1',
  normalizeSnakeRules({ headMoveEveryRounds: 0 }).headMoveEveryRounds === 1 &&
  normalizeSnakeRules({ headMoveEveryRounds: 3.6 }).headMoveEveryRounds === 4 &&
  normalizeSnakeRules({ headMoveEveryRounds: 'abc' }).headMoveEveryRounds === 10);
check('non-object input gives the defaults', same(normalizeSnakeRules(null), DEFAULT_SNAKE_RULES) && same(normalizeSnakeRules('x'), DEFAULT_SNAKE_RULES) && same(normalizeSnakeRules([1, 2]), DEFAULT_SNAKE_RULES));

saveSnakeRules({ ...DEFAULT_SNAKE_RULES, finish: 'bounce' });
check('reset returns the defaults and clears the saved rules', same(resetSnakeRules(), DEFAULT_SNAKE_RULES) && same(loadSnakeRules(), DEFAULT_SNAKE_RULES) && !store.has('ludo_snake_rules_v2'));

console.log(`\n🎉 All ${passed} snake_rules checks passed!`);
