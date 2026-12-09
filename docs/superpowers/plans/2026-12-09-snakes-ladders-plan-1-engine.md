# Snakes & Ladders — Plan 1: Engine, Boards, Rules Config

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pure, fully tested Snakes & Ladders rules engine, the three board layouts, and the saved rules config — no UI.

**Architecture:** New folder `src/snake/` of pure TypeScript modules: `types.ts`, `board.ts` (geometry + validator), `boards.ts` (3 layouts + selected-board storage), `rules.ts` (rule config + storage), `engine.ts` (game state, `applyRoll`, head moves, first-player roll). The RNG is injected (`SnakeRng`), so every rule is testable with scripted dice.

**Tech Stack:** TypeScript, tests with `tsx` and plain `check()` scripts (no framework), same style as `tests/snake_page_1.test.ts`.

**Spec:** `docs/superpowers/specs/2026-12-09-snakes-ladders-design.md`

## Global Constraints

- Square 1 bottom-left, 10 bottom-right, 11 above 10, 100 top-left. `row=(n-1)//10`; `col=(n-1)%10` when row is even, else `9-(n-1)%10`.
- One die (1-6), forward only; only the final landing square counts; at most one jump per move, never chained; a ladder to 100 also wins; two tokens may share a square (no capture).
- Defaults: finish `exact`; extra turn on 6 on; extra turn on overshoot 6 on; three 6s `void`; start on first roll (no 6 needed); end policy `firstWinner`; head-move every `1` round (range 1-10); Freeze on; Red Jump on.
- Freeze: lander skips their next normal turn (a 6's extra roll in the same turn still happens). Red Jump: random 1-5, 50/50 forward/backward, backward floors at square 1, forward past 100 cancelled, exactly 100 wins, result triggers nothing.
- Storage keys: rules `ludo_snake_rules`, board `ludo_snake_board`. Never touch `ludo_custom_rules` or any Pass N Play key.
- No raw hex colours; no UI files; do not edit existing files except `package.json` (append tests to the `"test"` script). Do NOT commit (the working tree has unrelated pending changes); commit only if the user asks.
- Verification: `npx tsc --noEmit -p .` prints nothing; `npm test` prints no `FAIL`.

## Review Focus

1. A player frozen while the only other player is also frozen must not loop forever (turn passing terminates) — Task 5.
2. Finished players are skipped in turn order and round counting for 3-4 player `playToEnd` games — Task 5.
3. Bounce-back from 99 with a 6 (lands on 95) and a bounce that lands on a snake head — Task 4.
4. Every moving snake head always has at least one valid alternative square in its row, so a head move never silently does nothing on the shipped boards — Task 5.
5. Corrupted saved rules (wrong types, out-of-range round count, invalid JSON) fall back field-by-field to defaults — Task 3.

---

### Task 1: Types and board geometry/validator

**Files:**
- Create: `src/snake/types.ts`, `src/snake/board.ts`
- Create: `tests/snake_board.test.ts`
- Modify: `package.json` (append ` && tsx tests/snake_board.test.ts && tsx tests/snake_rules.test.ts && tsx tests/snake_engine.test.ts` to the `"test"` script now; the later test files are created in Tasks 3 and 4 — create each as an empty-but-valid script first so `npm test` keeps working: `console.log('placeholder')`)

**Interfaces:**
- Produces in `types.ts`: `SnakeBoardId = 'moving' | 'classic' | 'pit'`; `Snake {head:number; tail:number}`; `Ladder {base:number; top:number}`; `BoardLayout {id: SnakeBoardId; name: string; blurb: string; snakes: Snake[]; ladders: Ladder[]; freeze: number[]; redJump: number[]; movingSnakes: boolean}`; `SnakeRng {next(): number; range(min: number, max: number): number; pick<T>(a: T[]): T; d6(): number}` (the existing `createPRNG()` result satisfies it); `SnakeRules` (fields: `finish:'exact'|'bounce'`, `extraTurnOnSix:boolean`, `extraTurnOnOvershootSix:boolean`, `threeSixes:'void'|'backToStart'`, `needSixToStart:boolean`, `endPolicy:'firstWinner'|'playToEnd'`, `headMoveEveryRounds:number`, `freezeEnabled:boolean`, `redJumpEnabled:boolean`); `SnakeEvent` (union; defined in Task 4 — declare it there in `types.ts`).
- Produces in `board.ts`: `squareToCell(n: number): {row: number; col: number}` (row 0 = bottom row); `cellToSquare(row: number, col: number): number`; `rowOfSquare(n: number): number`; `validateBoard(layout: BoardLayout): string[]` (empty array = valid).

- [ ] **Step 1: Write the failing test** `tests/snake_board.test.ts` (same `check()` header as `tests/snake_page_1.test.ts`, no localStorage needed). Assertions:
  - `squareToCell(1)` → `{row:0,col:0}`; `(10)` → `{row:0,col:9}`; `(11)` → `{row:1,col:9}`; `(20)` → `{row:1,col:0}`; `(21)` → `{row:2,col:0}`; `(100)` → `{row:9,col:0}`; `(91)` → `{row:9,col:9}`.
  - `cellToSquare(squareToCell(n))` equals `n` for every n in 1..100; `rowOfSquare(10) === 0`, `rowOfSquare(11) === 1`, `rowOfSquare(100) === 9`.
  - `validateBoard` returns `[]` for the user's example layout `{snakes:[{head:62,tail:19},{head:97,tail:78}], ladders:[{base:4,top:25},{base:28,top:84}], freeze:[], redJump:[], movingSnakes:false}` (with any id/name/blurb).
  - `validateBoard` returns a non-empty array (each case separately) for: a snake whose tail is the base of a ladder (chaining); a ladder top equal to a snake head; two snakes with the same tail; a ladder with `base >= top`; a snake with `head <= tail`; a snake head on 100; a ladder base on 1; a snake head and tail in the same row; a power square on 1, on 100, or equal to a snake head; a square number outside 1..100 or non-integer.

- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_board.test.ts` — Expected: module `../src/snake/board` not found.

- [ ] **Step 3: Implement** `types.ts` (types only) and `board.ts`. `validateBoard` rule: every special square (snake heads and tails, ladder bases and tops, freeze and red-jump squares) must be an integer in 1..100 and pairwise distinct; snake `head <= 99`, `head > tail`, `rowOfSquare(head) > rowOfSquare(tail)`; ladder `base >= 2`, `top <= 100`, `base < top`; power squares in 2..99. Each violation adds one human-readable string.

- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_board.test.ts` — Expected: all `✅ PASS`, exit 0. Then `npx tsc --noEmit -p .` prints nothing.

---

### Task 2: The three boards and selected-board storage

**Files:**
- Create: `src/snake/boards.ts`
- Modify: `tests/snake_board.test.ts` (append)

**Interfaces:**
- Consumes: `BoardLayout`, `SnakeBoardId`, `validateBoard`, `rowOfSquare`.
- Produces in `boards.ts`: `SNAKE_BOARDS: BoardLayout[]` (order: moving, classic, pit); `getBoard(id: SnakeBoardId): BoardLayout`; `SNAKE_BOARD_STORAGE_KEY = 'ludo_snake_board'`; `loadSnakeBoardId(): SnakeBoardId` (default `'moving'`, unknown/corrupt → `'moving'`); `saveSnakeBoardId(id: SnakeBoardId): void`. Both storage functions swallow storage errors.

- [ ] **Step 1: Write the failing test** (append; add the in-memory `localStorage` stub at the top of the file as in `tests/snake_page_1.test.ts`):
  - `SNAKE_BOARDS.map(b => b.id)` equals `['moving','classic','pit']`; each has a non-empty `name` and `blurb`.
  - `validateBoard(b)` is `[]` for all three.
  - Counts: moving → 7 snakes, 7 ladders, 3 freeze, 2 redJump, `movingSnakes` true; classic → 8 snakes, 8 ladders, 0 freeze, 0 redJump, `movingSnakes` false; pit → 12 snakes, 6 ladders, 3 freeze, 3 redJump, `movingSnakes` true.
  - Head rows (`new Set(snakes.map(s => rowOfSquare(s.head)))`): moving and pit sets share no row; pit has more snakes than moving.
  - Storage: empty → `'moving'`; save `'pit'` then load → `'pit'`; stored `'banana'` → `'moving'`.

- [ ] **Step 2: Run to see it fail** (module `../src/snake/boards` not found).

- [ ] **Step 3: Implement** `boards.ts` with exactly this data (head→tail for snakes, base→top for ladders; checked valid):
  - **moving** ("Moving Snakes"): snakes 96→75, 93→68, 77→49, 58→36, 53→27, 34→12, 24→6; ladders 2→23, 9→31, 14→45, 38→59, 47→84, 65→91, 72→98; freeze 17, 44, 83; redJump 29, 62.
  - **classic** ("Classic"): snakes 99→41, 91→73, 87→63, 64→38, 56→15, 49→11, 46→25, 16→6; ladders 3→22, 5→8, 20→39, 27→55, 34→54, 51→67, 71→92, 80→95; no powers.
  - **pit** ("Snake Pit"): snakes 89→61, 86→64, 83→52, 68→47, 65→44, 62→23, 48→29, 45→26, 42→7, 19→5, 17→9, 14→3; ladders 4→37, 12→50, 22→60, 40→78, 55→90, 67→94; freeze 31, 57, 76; redJump 25, 73, 88.
  Give each a one-line `blurb` (e.g. moving: "Snake heads slide along their row. Freeze and Red Jump powers."; classic: "Fixed snakes, no powers."; pit: "Twelve snakes, more danger. Freeze and Red Jump powers.").

- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_board.test.ts` all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 3: Rules config (`rules.ts`)

**Files:**
- Create: `src/snake/rules.ts`, `tests/snake_rules.test.ts` (replace the placeholder)

**Interfaces:**
- Consumes: `SnakeRules` from `types.ts`.
- Produces: `SNAKE_RULES_STORAGE_KEY = 'ludo_snake_rules'`; `DEFAULT_SNAKE_RULES: SnakeRules` (values per Global Constraints); `normalizeSnakeRules(raw: unknown): SnakeRules` (field-by-field; unknown/invalid field → default; `headMoveEveryRounds` rounded and clamped to 1..10); `loadSnakeRules(): SnakeRules`; `saveSnakeRules(rules: SnakeRules): void`; `resetSnakeRules(): SnakeRules` (removes the key, returns defaults). Storage errors are swallowed.

- [ ] **Step 1: Write the failing test** (in-memory `localStorage` stub):
  - `DEFAULT_SNAKE_RULES` equals `{finish:'exact', extraTurnOnSix:true, extraTurnOnOvershootSix:true, threeSixes:'void', needSixToStart:false, endPolicy:'firstWinner', headMoveEveryRounds:1, freezeEnabled:true, redJumpEnabled:true}`.
  - Empty storage → `loadSnakeRules()` equals the defaults.
  - Save `{...defaults, finish:'bounce', headMoveEveryRounds:4, needSixToStart:true}` then load → same object.
  - Review focus 5: stored `'{bad json'` → defaults; stored `{"finish":"sideways","extraTurnOnSix":"yes","headMoveEveryRounds":99,"threeSixes":"backToStart"}` → `finish:'exact'`, `extraTurnOnSix:true`, `headMoveEveryRounds:10`, `threeSixes:'backToStart'` (others default); `headMoveEveryRounds:0` → `1`; `3.6` → `4`; `"abc"` → `1`.
  - `resetSnakeRules()` returns defaults and `load` afterwards returns defaults.
  - The key is `ludo_snake_rules` and no `ludo_custom_rules` write occurs.

- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_rules.test.ts` — module not found.
- [ ] **Step 3: Implement** `rules.ts`.
- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_rules.test.ts` all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 4: Engine core — state, movement, jumps, finish, win

**Files:**
- Create: `src/snake/engine.ts`, `tests/snake_engine.test.ts` (replace the placeholder)
- Modify: `src/snake/types.ts` (add `SnakeEvent`)

**Interfaces:**
- Consumes: `BoardLayout`, `SnakeRules`, `SnakeRng`, `DEFAULT_SNAKE_RULES`.
- Produces in `types.ts`: `SnakeEvent` = union of `{type:'move'; seat:number; from:number; to:number}` | `{type:'ladder'; seat:number; from:number; to:number}` | `{type:'snake'; seat:number; from:number; to:number}` | `{type:'blocked'; seat:number; reason:'overshoot'|'need-six'|'jump-cancelled'}` | `{type:'win'; seat:number; rank:number}` | `{type:'turn'; from:number; to:number}` plus the Task 5 members `'freeze'|'redJump'|'extraTurn'|'threeSixes'|'enter'|'skip'|'headsMoved'|'gameOver'` (add them in Task 5).
- Produces in `engine.ts`: `SnakePlayerState {position:number; skipNext:boolean; sixesInRow:number; mustRollSix:boolean; rank:number|null}` (position 0 = not yet on the board); `SnakeGameState {board:BoardLayout; rules:SnakeRules; players:SnakePlayerState[]; current:number; roundsCompleted:number; winners:number[]; status:'playing'|'finished'}`; `createGame(opts:{board:BoardLayout; playerCount:2|3|4; rules?:SnakeRules; firstSeat?:number}): SnakeGameState` (rules default to `DEFAULT_SNAKE_RULES`; the state's `board` is a deep copy with Freeze/Red Jump squares removed when the rule disables them; `firstSeat` default 0; `mustRollSix` true for everyone only when `needSixToStart`); `applyRoll(state:SnakeGameState, roll:number, rng:SnakeRng): {state:SnakeGameState; events:SnakeEvent[]}` (pure — never mutates the input; throws `Error` when `status !== 'playing'` or `roll` is not an integer 1..6).
- Task 4 behaviour of `applyRoll`: target = position + roll; `exact` finish: target > 100 → `blocked`/`overshoot`, no move; `bounce`: target > 100 → `200 - target`; then final-landing resolution in this order: ladder base → top, else snake head → tail; position 100 after resolution = win (rank = winners.length + 1; the winner leaves the rotation; no extra roll); turn passes to the next seat (`{type:'turn'}`) unless a later task grants an extra turn. Task 4 uses fixed rule values only for these; the 6-related rules arrive in Task 5.

- [ ] **Step 1: Write the failing test.** Fixture `TEST_BOARD` = the user's example layout (ladders 4→25, 28→84; snakes 62→19, 97→78; no powers); helper `game(positions: number[], rules?)` builds a 2-4 seat state via `createGame` then sets `players[i].position`. Assertions (roll → resulting position of the roller; `events` contain the named type):
  - 24 + roll 4 → 84, events include `ladder` from 28 to 84 (this is the user's "24 pe 4 → 28 → ladder → 84").
  - 80 + 4 → 84 and no `ladder`/`snake` event (landing on a ladder top does nothing).
  - 93 + 4 → 78 with a `snake` event from 97 to 78.
  - 98 + 5, `exact` → stays 98, `blocked` overshoot, and `current` moves to the next seat.
  - Review focus 3: 98 + 5, `bounce` → 78 (bounce to 97 = snake head → 78); 99 + 6, `bounce` on a layout without a snake at 95 → 95.
  - 94 + 6 → 100: `win` event with rank 1, player's `rank` is 1, `winners` is `[seat]`, `status` is `'finished'` for 2 players, and no extra turn even though the roll was 6.
  - A ladder ending on 100 wins: layout with ladder 90→100, a player on 86 rolling 4 → position 100, `win`.
  - A move landing on a snake tail or ladder top triggers nothing further: a layout where a ladder top is a different square from any snake head (validator guarantees distinctness) — assert via 80 + 4 above.
  - Two players may stand on the same square: seat 0 at 10, seat 1 at 10, seat 0 rolls 3 → seat 1 still at 10, no capture events.
  - `applyRoll` does not mutate its input (deep-equal snapshot before/after) and throws for roll 0, 7, 2.5, and for a finished game.
  - `createGame` removes power squares when `freezeEnabled`/`redJumpEnabled` are false and keeps them when true (use the real `moving` board).

- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_engine.test.ts` — module `../src/snake/engine` not found.
- [ ] **Step 3: Implement** `createGame` and `applyRoll` (Task 4 behaviour above) in `engine.ts`, and add the Task 4 members of `SnakeEvent` in `types.ts`. Turn passing uses an internal `advanceTurn(state: SnakeGameState, events: SnakeEvent[]): void` that moves `current` to the next seat that has no `rank`; Task 5 extends it.
- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_engine.test.ts` all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 5: Engine special rules — sixes, powers, end policies, rounds, moving heads, first player

**Files:**
- Modify: `src/snake/engine.ts`, `src/snake/types.ts` (the remaining `SnakeEvent` members)
- Modify: `tests/snake_engine.test.ts` (append)

**Interfaces:**
- Consumes: everything from Task 4.
- Produces in `engine.ts`: `moveSnakeHeads(board: BoardLayout, rng: SnakeRng): {board: BoardLayout; moves: {tail: number; from: number; to: number}[]}` (pure; each head moves to `rng.pick` of the valid squares in its own row: not 1, not 100, not any ladder base/top, not any power square, not any other snake's head or tail (use the already-updated heads), not its current square unless it is the only option; if there is no valid square the head stays); `roundsUntilHeadsMove(state: SnakeGameState): number | null` (null when `!board.movingSnakes`; otherwise `N - (roundsCompleted % N)` where `N = rules.headMoveEveryRounds`); `pickFirstSeat(playerCount: number, rng: SnakeRng): {seat: number; rounds: {seat: number; roll: number}[][]}` (every contender rolls `rng.d6()`; highest wins; ties re-roll only the tied seats; `rounds` records each roll round); `applyRoll` extended with the rules below.
- Remaining `SnakeEvent` members: `{type:'freeze'; seat:number}` | `{type:'redJump'; seat:number; from:number; to:number; steps:number}` (steps negative when backward) | `{type:'extraTurn'; seat:number}` | `{type:'threeSixes'; seat:number; result:'void'|'backToStart'}` | `{type:'enter'; seat:number}` | `{type:'skip'; seat:number}` | `{type:'headsMoved'; moves:{tail:number; from:number; to:number}[]}` | `{type:'gameOver'}`.
- `applyRoll` rules added in this task, in this order each turn: (1) `sixes = roll===6 ? sixesInRow+1 : 0`; a third six: event `threeSixes`; `void` → no move, `backToStart` → position 0 and `mustRollSix` true; turn passes. (2) `mustRollSix` and `roll !== 6` → `blocked`/`need-six`; `mustRollSix` and `roll === 6` → position 1, `mustRollSix` false, event `enter`. (3) otherwise move as in Task 4. (4) Landing on Freeze (if present on the board) → `skipNext` true + `freeze` event; landing on Red Jump → `rng.next() < 0.5` means backward, `k = rng.range(1,5)`; backward → `max(1, pos-k)`; forward → `pos+k`, cancelled (`blocked`/`jump-cancelled`, stays) if `> 100`; the result triggers nothing; reaching 100 = win. (5) Extra turn if `roll===6 && rules.extraTurnOnSix` and the player did not win and the move was not an overshoot-block (an overshoot-blocked 6 still gets it only when `extraTurnOnOvershootSix`) and it was not a void/back-to-start third six; the player keeps `current`, event `extraTurn`. Otherwise `sixesInRow` resets to 0 and `advanceTurn` runs. (6) End: `firstWinner` → the first win ends the game; `playToEnd` → ends when all but one player have a rank (the last player gets the final rank and is appended to `winners`); event `gameOver`, `status` `'finished'`. (7) `advanceTurn` skips seats with a rank; a seat with `skipNext` is skipped once (flag cleared, event `skip`) and the search continues (terminates because each skip clears a flag); every time the search passes from a higher seat index to a lower-or-equal one, `roundsCompleted` increases by 1, and if `board.movingSnakes && roundsCompleted % rules.headMoveEveryRounds === 0` the heads move (`moveSnakeHeads`, event `headsMoved`).

- [ ] **Step 1: Write the failing test** (append; use a `scriptedRng({next:number[], range:number[], pick:number[], d6:number[]})` helper that consumes the arrays in order — `pick` entries are indices into the offered array — and throws if an array runs dry). Assertions with `TEST_BOARD` unless noted:
  - Roll 6 from 10, default rules → position 16, same `current`, an `extraTurn` event; with `extraTurnOnSix:false` the turn passes.
  - Third six: with `sixesInRow` 2 preset, roll 6 → position unchanged, `threeSixes`/`void`, turn passes, `sixesInRow` 0; with `threeSixes:'backToStart'` → position 0 and `mustRollSix` true, and a following roll of 3 → `blocked`/`need-six`, a roll of 6 → position 1 with an `enter` event (and an extra turn).
  - `needSixToStart:true`: a new game has `mustRollSix` true for all; roll 4 → `need-six`, position 0, turn passes; roll 6 → position 1, `enter`, extra turn.
  - Overshoot with a 6 (position 98... use position 96 + 6, exact): `blocked`; with `extraTurnOnOvershootSix:true` (default) `current` unchanged; with false the turn passes.
  - Freeze: board with `freeze:[7]`, 2 players, seat 0 at 3 rolls 4 → position 7, event `freeze`, `skipNext` true, turn passes to seat 1; seat 1 rolls (any non-win) → next `current` is seat 1 again (seat 0 skipped, `skip` event, flag cleared); a following full pass returns to seat 0 normally. A 6 on the freeze square: extra roll still happens (`current` unchanged) and the skip applies afterwards.
  - Review focus 1: 2 players both `skipNext` true → `advanceTurn` terminates and returns a valid `current` (no hang; test completes).
  - Red Jump: board with `redJump:[7]`, seat at 3 rolls 4 → forward with `rng.next()=0.9`, `range=3` → position 10, event `redJump` steps +3; backward with `next=0.1`, `range=5` at square 7 coming from 3 → `max(1, 7-5)` = 2, steps -5; backward from square 2... (power square 3, roll 1 from 2, `next=0.1`, `range=5`) → 1; forward past 100 cancelled: board with `redJump:[98]`, seat at 94 rolls 4 → lands 98, `next=0.9`, `range=5` → stays 98, `blocked`/`jump-cancelled`; forward to exactly 100 (`range=2` from 98) → position 100, `win`. The result square triggers nothing: a Red Jump from 7 that lands on a ladder base (set up with ladder base 10) leaves the token at 10.
  - Powers disabled via rules (`freezeEnabled:false`) → landing on that square does nothing.
  - End policies: 3 players, `firstWinner` → game ends at the first win; `playToEnd` → after the first win `status` is still `'playing'`, the winner is skipped in rotation, game ends when the second player wins (`winners` has all 3 seats, last gets rank 3); 2 players `playToEnd` ends at the first win.
  - Review focus 2: 4 players, `playToEnd`, seat 1 finished → turn order goes 0 → 2 → 3 → 0 and `roundsCompleted` increases once per full pass.
  - Rounds and heads (use the real `moving` board with a scripted `pick`): `roundsUntilHeadsMove` is 1 at start with `headMoveEveryRounds:1`, 3 at start with 3; after the last seat's turn passes to seat 0 the round counter is 1 and a `headsMoved` event fires only when `roundsCompleted % N === 0`; classic board → `null` and never `headsMoved`.
  - `moveSnakeHeads` on `moving` and `pit` with `Math.random`-seeded `createPRNG(1)`, 200 runs each: every new head stays in its original row, is never 1/100/a ladder end/a power square/another snake's head or tail, tails unchanged, `validateBoard` of the result is `[]`; Review focus 4: for every snake of both boards there is at least one valid alternative square (move result differs from the starting head for at least one of 20 seeds per snake).
  - `pickFirstSeat`: scripted `d6` `[3,6,2]` for 3 players → seat 1; tie `[5,5,2]` then `[1,4]` for the two tied seats → seat 1 with 2 recorded roll rounds; result seat is always within `0..playerCount-1` over 200 random runs.

- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_engine.test.ts` — Expected: FAIL on the first appended check (missing exports / wrong behaviour).
- [ ] **Step 3: Implement** the rules above in `engine.ts` and add the remaining `SnakeEvent` members in `types.ts`.
- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_engine.test.ts` all PASS.

---

### Task 6: Full verification

**Files:** none (read-only checks)

- [ ] **Step 1:** `npx tsc --noEmit -p .` — Expected: no output.
- [ ] **Step 2:** `npm test` — Expected: exit 0, no line containing `FAIL`, and the last lines are the snake test summaries.
- [ ] **Step 3:** `npm run build` — Expected: `built in …`, exit 0.
- [ ] **Step 4:** Report to the user: files created, test counts, and that nothing was committed.
