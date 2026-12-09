# Snakes & Ladders — Plan 2: Rules Settings Tab and `snake_page_2` (Board Selection)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Snakes & Ladders Rules" tab in Settings, and a board-selection page `snake_page_2` (with drawn board previews) that page 1's Play button opens.

**Architecture:** Pure drawing geometry in `src/snake/boardGeometry.ts` (unit-tested), an SVG component `SnakeBoardView` that draws any `BoardLayout` (reused later by the game screen), a self-contained `SnakeRulesPanel` mounted as a third tab in `SetupModal`, and `SnakePage2Screen` built on the `SetupUI` primitives. Wiring edits in `App.tsx`, `types/ludo.ts`, `nativeNavigation.ts`, `SnakePage1Screen.tsx`.

**Tech Stack:** React 18 + TypeScript + Tailwind classes, inline SVG, lucide-react, `tsx` check-style tests.

**Spec:** `docs/superpowers/specs/2026-12-09-snakes-ladders-design.md`; builds on Plan 1 (`src/snake/*`) and `snake_page_1`.

## Global Constraints

- Screen ids/hashes: `SNAKE_PAGE_2` / `snake_page_2`; files `SnakePage2Screen.tsx`, `SnakeBoardView.tsx`, `SnakeRulesPanel.tsx`, `src/snake/boardGeometry.ts`; test file `tests/snake_page_2.test.ts`.
- Visual reference: a wooden-framed board, alternating dark-green and cream squares, numbered squares, `100 FINISH` top-left, `1 START` bottom-left, tapered coloured snakes, wooden ladders. Do not embed or copy the reference screenshot (`public/snake&dagger.png`); draw everything in SVG.
- Colours come from new CSS variables in the first `:root` block of `src/index.css` (raw hex is only allowed there). New `.ts/.tsx` files contain no `#hex` literals.
- Rules are saved with the existing `saveSnakeRules` (`ludo_snake_rules`); the board with `saveSnakeBoardId` (`ludo_snake_board`). Ludo's `ludo_custom_rules` is never touched.
- Page 2 Start shows a toast ("Game screen comes next") until Plan 3 adds the game screen. Back on page 2 goes to `snake_page_1`; Android Back does the same. Page 1 Play goes to page 2.
- Do not edit Pass N Play screens. Edits to `SetupModal.tsx` are additive (tab type, tab button, one render branch). Do NOT commit (unrelated pending changes exist).
- Verification: `npx tsc --noEmit -p .` prints nothing; `npm test` has no `FAIL`; `npm run build` succeeds.

## Review Focus

1. Opening `#snake_page_2` must show page 2, not page 1 (both hashes contain `snake`) — pinned in Task 4.
2. Snake and ladder drawings must never leave the board area, even for the longest and shortest snakes/ladders on all three boards — pinned in Task 1.
3. The Settings tab must reflect the saved rules on open and survive a bad saved value (falls back to defaults) — pinned in Task 3.
4. "Extra turn on overshoot 6" only matters in exact-finish mode; the control must be visibly disabled in bounce mode — pinned in Task 3.
5. The 3-tab header must not overflow on a 360 px wide phone — checked visually in Task 5.

---

### Task 1: Board drawing geometry and CSS colours

**Files:**
- Create: `src/snake/boardGeometry.ts`, `tests/snake_page_2.test.ts`
- Modify: `src/index.css` (add variables in the first `:root` block), `package.json` (append ` && tsx tests/snake_page_2.test.ts` to the `"test"` script)

**Interfaces:**
- Produces in `boardGeometry.ts` (board drawing space is a 100 x 100 grid; each square is 10 x 10):
  `cellCenter(square: number): {x: number; y: number}` (square 1 → `{x:5,y:95}`, 10 → `{x:95,y:95}`, 11 → `{x:95,y:85}`, 100 → `{x:5,y:5}`);
  `snakePolygon(head: number, tail: number, seed: number): string` (SVG `points` string of a tapered, wavy body: about 1.8 units wide at the head narrowing to 0.5 at the tail; every coordinate clamped to 0..100; at least 20 points);
  `ladderParts(base: number, top: number): {rails: [{x1:number;y1:number;x2:number;y2:number}, {x1:number;y1:number;x2:number;y2:number}]; rungs: {x1:number;y1:number;x2:number;y2:number}[]}` (two parallel rails 2.4 units apart centred on the base→top line; one rung roughly every 6 units along the length, at least 2; all coordinates clamped to 0..100).
- CSS variables (first `:root`): `--snake-board-dark`, `--snake-board-light`, `--snake-frame`, `--snake-frame-edge`, `--snake-ladder`, `--snake-ladder-rung`, `--snake-s1`, `--snake-s2`, `--snake-s3`, `--snake-s4` (snake body colours: two greens, a red-brown, a teal), `--snake-eye`, `--snake-power-freeze`, `--snake-power-red`.

- [ ] **Step 1: Write the failing test** `tests/snake_page_2.test.ts` (same `check()` header and in-memory `localStorage` stub as `tests/snake_board.test.ts`). Assertions:
  - `cellCenter` for squares 1, 10, 11, 100 as above; `cellCenter(n)` for every n in 1..100 has `x`,`y` in 5..95.
  - `snakePolygon(96, 75, 0)` returns a string of space-separated `x,y` pairs, at least 20 pairs, every number within 0..100.
  - Review focus 2: for every snake and ladder of all three boards (`SNAKE_BOARDS`), every coordinate returned by `snakePolygon(head, tail, index)` and `ladderParts(base, top)` is within 0..100; each ladder has 2 rails and at least 2 rungs; a short snake (head 17 → tail 9) still gives at least 20 points.
  - `src/index.css` first `:root` block defines each variable listed above (regex per name on the file text).

- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_page_2.test.ts` — Expected: module `../src/snake/boardGeometry` not found.
- [ ] **Step 3: Implement** `boardGeometry.ts` (wave: perpendicular offset `sin(t * PI * (2 + seed % 2)) * amp` with `amp` = min(3, length / 8); width interpolates head→tail) and add the CSS variables (dark green, cream, wood browns, snake colours, white eye, ice blue, red) to `src/index.css`.
- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_page_2.test.ts` all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 2: `SnakeBoardView` (SVG board)

**Files:**
- Create: `src/components/SnakeBoardView.tsx`
- Modify: `tests/snake_page_2.test.ts` (append)

**Interfaces:**
- Consumes: `BoardLayout`, `cellCenter`, `snakePolygon`, `ladderParts`, `squareToCell`, CSS variables from Task 1.
- Produces: `export const SnakeBoardView: React.FC<{ layout: BoardLayout; showNumbers?: boolean; className?: string; label?: string }>` — a square `<svg viewBox="0 0 108 108" role="img" aria-label={label}>`: wooden frame (rounded rect, `--snake-frame` with `--snake-frame-edge` stroke), the 10x10 checker (`--snake-board-dark`/`--snake-board-light`, offset 4 into the frame), optional square numbers (`showNumbers`, font size ~2.6), a `FINISH` label on 100 and a `START` label on 1, ladders (rails + rungs, `--snake-ladder`/`--snake-ladder-rung`), snakes (tapered polygon in `--snake-s1..4` cycling by index, a round head with two `--snake-eye` dots), Freeze squares (ice-blue circle with a six-arm star) and Red Jump squares (red circle with an up/down arrow pair). The board drawing group is translated by (4,4).

- [ ] **Step 1: Write the failing test** (append): source checks on `SnakeBoardView.tsx`: exports `SnakeBoardView`; imports from `../snake/boardGeometry`; uses `var(--snake-board-dark)` and `var(--snake-board-light)`; contains `viewBox="0 0 108 108"`, `role="img"`, and the words `FINISH` and `START`; has no raw hex (`#[0-9a-fA-F]{3,8}\b`); maps `layout.snakes`, `layout.ladders`, `layout.freeze` and `layout.redJump`.
- [ ] **Step 2: Run to see it fail** (file not found).
- [ ] **Step 3: Implement** `SnakeBoardView.tsx` per the interface.
- [ ] **Step 4: Run and confirm pass:** test file all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 3: Snakes & Ladders Rules tab in Settings

**Files:**
- Create: `src/components/SnakeRulesPanel.tsx`
- Modify: `src/components/SetupModal.tsx` (tab type, tab button, one render branch), `tests/snake_page_2.test.ts` (append)

**Interfaces:**
- Consumes: `loadSnakeRules`, `saveSnakeRules`, `resetSnakeRules`, `normalizeSnakeRules`, `SnakeRules`.
- Produces: `export const SnakeRulesPanel: React.FC` (no props; reads the saved rules on mount, saves on every change). Rows, in order, with these labels: `Finish` (`Exact roll` / `Bounce back`), `Extra turn on a 6` (on/off), `Extra turn on an overshoot 6` (on/off; shows a dimmed, non-clickable state with the hint "Exact finish only" when Finish is Bounce back), `Three 6s in a row` (`Void turn` / `Back to start`), `Start` (`First roll` / `Need a 6`), `3-4 player game end` (`First winner` / `Play to the end`), `Freeze power` (on/off), `Red Jump power` (on/off), `Snake heads move every` (stepper 1-10 rounds, `Decrease rounds` / `Increase rounds` buttons), and a `Reset to defaults` button. Styles copy the Custom Rules tab (rounded slate panels, amber active state, `OnOff` switch look). `SetupModal`: `activeTab` type becomes `'settings' | 'rules' | 'snake'`; a third tab button labelled `Snake & Ladder Rules` (wrap-friendly: add `flex-wrap` to the tab row); render `<SnakeRulesPanel />` when `activeTab === 'snake'`.

- [ ] **Step 1: Write the failing test** (append): source checks on `SnakeRulesPanel.tsx` — it contains every label above; uses `loadSnakeRules(`, `saveSnakeRules(`, `resetSnakeRules(`; uses `normalizeSnakeRules(` when applying a change (so the round count is clamped); has `aria-label="Decrease rounds"` and `"Increase rounds"`; Review focus 4: contains the text `Exact finish only`; no raw hex. `SetupModal.tsx` contains `SnakeRulesPanel`, `'snake'` and `Snake & Ladder Rules`. Also a behaviour check using the real `normalizeSnakeRules` + `saveSnakeRules`/`loadSnakeRules` through the stub storage: saving `{...DEFAULT_SNAKE_RULES, headMoveEveryRounds: 99}` then loading gives 10 (Review focus 3), and a stored `'{bad'` loads the defaults.
- [ ] **Step 2: Run to see it fail** (file not found).
- [ ] **Step 3: Implement** `SnakeRulesPanel.tsx` and the three additive edits in `SetupModal.tsx`.
- [ ] **Step 4: Run and confirm pass:** test file all PASS; `npx tsc --noEmit -p .` clean; `npx tsx tests/custom_settings.test.ts` still passes (it reads `SetupModal.tsx`).

---

### Task 4: `snake_page_2` and navigation

**Files:**
- Create: `src/components/SnakePage2Screen.tsx`
- Modify: `src/types/ludo.ts` (add `'SNAKE_PAGE_2'` to `AppScreen`), `src/App.tsx`, `src/utils/nativeNavigation.ts`, `src/components/SnakePage1Screen.tsx`, `tests/snake_page_1.test.ts` (update the Play/toast check), `tests/snake_page_2.test.ts` (append)

**Interfaces:**
- Consumes: `SnakeBoardView`, `SNAKE_BOARDS`, `getBoard`, `loadSnakeBoardId`, `saveSnakeBoardId`, `SetupShell`/`GlassPanel`/`SectionHeader`/`PrimaryButton` from `./SetupUI`.
- Produces: `export const SnakePage2Screen: React.FC<{ onBack: () => void; soundEnabled: boolean; onToggleSound: () => void }>`. Layout inside `SetupShell` (title `Choose Board`, `backLabel="Back to players"`): a `GlassPanel` with a large `SnakeBoardView` (`showNumbers`) of the selected board plus its name and blurb; below it a radiogroup of the 3 boards as compact cards (small `SnakeBoardView` thumbnail, name, and one short tag line each: "Moving snakes · Powers", "Fixed · No powers", "12 snakes · Moving · Powers"), selected one highlighted like the page-1 token options; footer: centred `PrimaryButton` `Start` that shows a 2.4 s toast "Game screen comes next". The selected board is initialised with `loadSnakeBoardId()` and saved with `saveSnakeBoardId` on every change. `SnakePage1Screen` gains a required prop `onPlay: () => void`; its Play button saves the setup then calls `onPlay()` (the page-1 "board comes next" toast is removed; the theme toast stays). App: `SNAKE_PAGE_2: 'snake_page_2'` in `hashName`; the `snake_page_2` hash check comes BEFORE the generic `snake` check in both `getInitialScreen` and `handleHashChange` and `'SNAKE_PAGE_2'` joins the saved-screen whitelist; page 1 gets `onPlay={() => setCurrentScreen('SNAKE_PAGE_2')}`; a `currentScreen === 'SNAKE_PAGE_2'` branch renders `SnakePage2Screen` with `onBack={() => setCurrentScreen('SNAKE_PAGE_1')}`; `nativeNavigation.ts` adds `case 'SNAKE_PAGE_2': return { type: 'GO_TO', screen: 'SNAKE_PAGE_1' }`.

- [ ] **Step 1: Write the failing test** (append to `snake_page_2.test.ts`, and update `snake_page_1.test.ts`): source checks — `SnakePage2Screen.tsx` exports it, uses `SetupShell`, `title="Choose Board"`, `backLabel="Back to players"`, `role="radiogroup"`, maps `SNAKE_BOARDS`, uses `loadSnakeBoardId(` and `saveSnakeBoardId(`, `SnakeBoardView`, text `Game screen comes next`, no raw hex. `ludo.ts` has `'SNAKE_PAGE_2'`. `App.tsx` has `SNAKE_PAGE_2: 'snake_page_2'`, `<SnakePage2Screen`, `onPlay=` for page 1 and `onBack={() => setCurrentScreen('SNAKE_PAGE_1')}`. Review focus 1: in `App.tsx` the index of `includes('snake_page_2')` is smaller than the index of `includes('snake')` in both `getInitialScreen` (first occurrences) and `handleHashChange` (second occurrences). `nativeNavigation.ts` matches `/case 'SNAKE_PAGE_2':\s*return \{ type: 'GO_TO', screen: 'SNAKE_PAGE_1' \}/`. In `snake_page_1.test.ts` replace the check "Play shows a 'board comes next' toast" with: page 1 has `onPlay` in its props and calls `onPlay()`.
- [ ] **Step 2: Run to see it fail:** `npx tsx tests/snake_page_2.test.ts` (file not found for `SnakePage2Screen.tsx`).
- [ ] **Step 3: Implement** the page and all wiring edits listed above.
- [ ] **Step 4: Run and confirm pass:** `npx tsx tests/snake_page_2.test.ts`, `npx tsx tests/snake_page_1.test.ts` all PASS; `npx tsc --noEmit -p .` clean.

---

### Task 5: Full verification

**Files:** none

- [ ] **Step 1:** `npx tsc --noEmit -p .` — no output. `npm test` — exit 0, no `FAIL`. `npm run build` — `built in …`.
- [ ] **Step 2: Browser check** at 390 px and 360 px wide (headless Edge via the dev server): lobby → Snakes & Ladders → Play (with 2 colours chosen) → page 2 shows the large board and 3 cards; tapping each card switches the large board and saves `ludo_snake_board`; Start shows the toast; Back returns to page 1; open Settings from the lobby gear → third tab shows all rows, toggling Finish to Bounce back dims the overshoot row, the round stepper clamps at 1 and 10, reset restores defaults and the choices persist after reopening. Take screenshots of page 2 and the Settings tab and read them.
- [ ] **Step 3: Report** to the user: files changed, test counts, nothing committed, screenshots' findings.
