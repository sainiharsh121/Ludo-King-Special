# Session Summary 1: Snakes & Ladders Mode

> **Document Location:** `session-compact/ss_summary1.md`
> **Date:** 2026-12-09
> **Workspace:** `D:\ludo_new`
> **Scope:** Everything built for the new **Snakes & Ladders** mode (setup pages, rules, boards, engine, game screen).
> **Status:** `tsc --noEmit` clean, `npm test` has 0 FAIL, `npm run build` passes. **Nothing is committed yet.**

---

## 1. Flow

`Lobby tile` → `snake_page_1` (players, token, colours, names) → `snake_page_2` (choose board, **Start**) → `snake_game` (the match).

| Screen | AppScreen / hash | File |
|---|---|---|
| Setup: token, 2-4 players, colours, names | `SNAKE_PAGE_1` / `#snake_page_1` | `src/components/SnakePage1Screen.tsx` |
| Board selection (3 boards) | `SNAKE_PAGE_2` / `#snake_page_2` | `src/components/SnakePage2Screen.tsx` |
| The game | `SNAKE_GAME` / `#snake_game` | `src/components/SnakeGameScreen.tsx` |

`#snake_game` and `#snake_page_2` are checked before the generic `snake` hash check (initial load and hashchange). Android back: the game screen registers its own back handler (opens its Exit dialog); `resolveBackAction` has a fallback `SNAKE_GAME -> SNAKE_PAGE_2`.

## 2. Setup page 1 (`snake_page_1`)

- Random **colour dice** (distinct colours), **swap** colours of Player 1 and 2 (two-player), smaller colour boxes.
- Per-player **name editing** below (max 14 chars, blank falls back to "Player N").
- State and localStorage helpers in `src/utils/snakeSetup.ts` (`ludo_snake_token`, `_playercount`, `_hexes`, `_names`).

## 3. Rules (Settings tab)

- Third Settings tab **"Snake & Ladder Rules"**: `src/components/SnakeRulesPanel.tsx`, separate from the Ludo custom rules.
- `src/snake/rules.ts`, storage key `ludo_snake_rules`, each field validated on its own.
- Fields: finish `exact | bounce`, extra turn on 6, extra turn on overshoot 6, three 6s `void | backToStart`, need a 6 to start, end policy `firstWinner | playToEnd`, snake heads move every N rounds (1-10), Freeze on/off, Red Jump on/off.
- Only two powers exist: **Freeze** (skip next turn) and **Red Jump** (random 1-5 steps, forward or backward).

## 4. Boards (`src/snake/boards.ts`, `board.ts`)

| Id | Name | Behaviour |
|---|---|---|
| `moving` | Moving Snakes | Snake heads move randomly inside their own row every N rounds; has powers |
| `classic` | Classic | Fixed snakes, no powers |
| `pit` | Snake Pit | 12 snakes in different rows, has powers |

`validateBoard` checks every layout; the chosen board is stored under `ludo_snake_board`.

## 5. Engine (`src/snake/engine.ts`, pure TypeScript)

- `createGame`, `applyRoll` (returns new state + ordered `SnakeEvent[]`), `moveSnakeHeads`, `roundsUntilHeadsMove`, `pickFirstSeat` (highest roll, ties re-roll).
- Landing resolution never chains (ladder, snake, Freeze, Red Jump). Exact-finish or bounce, 3 sixes rule, extra turn on 6.
- **New this session:** `removePlayer` for Exit Player. Optional `left` flag on a player, a `left` event, left seats are skipped in the rotation. The last player in play wins by default. A finished player cannot be removed. A left player never gets a rank.
- `src/snake/playback.ts`: pure `buildPlayback(events, names)` and `squarePath(from, to, bounce)` turn engine events into UI steps (hop, slide, enter, remove, freeze, toast, headsMoved).

## 6. Board drawing

- `src/components/SnakeBoardView.tsx` (SVG, 108-unit viewBox) and `src/snake/boardGeometry.ts`.
- Freeze square uses `public/freeze_crystal.png`; Red Jump uses the lucide `Zap` icon (same as Pass N Play) plus a `⇄` mark.
- **Bug fixed:** the red jump icon flew out of its square because Tailwind `animate-bounce` uses `translateY(-25%)`, which inside an SVG is 25% of the whole 100-unit board. Replaced by `.snake-jump-bob` (fixed 0.7 unit).
- **Realistic snakes:** tapered body with outline, dorsal stripe, two layers of scale dots, head with slit-pupil eyes, nostrils and a flicking forked tongue (`.snake-tongue`). On the big board view the body **slithers** (SMIL `animate` of polygon/polyline points over 6 wave phases, head and tail stay on their squares, head rotates with the neck). Thumbnails stay static; `prefers-reduced-motion` turns the animation off.

## 7. Game screen (`snake_game`)

- **Ludo-style HUD** (`src/components/SnakePlayerHUD.tsx`): token box, dice box (`Dice3D`), golden pointer, plus player **name** and square/status above the card. Frozen snowflake, rank trophy, "Left" dimming.
- Seats clockwise: 2 players diagonal (top-left, bottom-right); 3: top-left, top-right, bottom-right; 4: all corners.
- Tokens are an overlay on the board (percent positioned, CSS transition for hop/slide, `.snake-token-hop`), spread when sharing a square, gold glow on the active token.
- Toast messages on the board for ladder, snake, Freeze, Red Jump, blocked rolls, extra turn, heads moved, "goes first".
- **3-dot menu** (bottom-left): **Exit Player** (reuses `ExitPlayerModal` through an adapter to the Ludo `Player` type) and **Exit** (confirm dialog).
- **Game over** (`src/components/SnakeGameOverModal.tsx`): winner, finishing order, players who left, confetti, **Rematch** and **Exit**.
- Back handlers use stable callbacks so the Android back stack keeps its order.
- Page 2 **Start** saves the board and calls `onStart` (old "Game screen comes next" toast and its dead code removed).

## 8. Verified (headless Chrome through DevTools protocol)

- 3-player and 4-player layouts with names, dice rolls, token hops, moving snake heads each round.
- Menu, Exit Player (select, confirm, token removed, "Left" badge, turn passes), last player wins, results card with confetti.
- Not checked on a real phone / Android build.

## 9. Tests

New or changed suites (all registered in `npm test`):

| File | Covers |
|---|---|
| `tests/snake_page_1.test.ts` | setup page, lobby tile |
| `tests/snake_board.test.ts` | geometry, validator, board catalogue, saved board |
| `tests/snake_rules.test.ts` | rules config validation and storage |
| `tests/snake_engine.test.ts` | engine core (68 checks) |
| `tests/snake_page_2.test.ts` | geometry, board view, icons, rules tab, page 2 (40 checks; Start check updated) |
| `tests/snake_game.test.ts` | **new**: `removePlayer` and playback steps (20 checks) |

## 10. Files touched

**New:** `src/snake/{types,board,boards,rules,engine,boardGeometry,playback}.ts`, `src/components/{SnakePage1Screen,SnakePage2Screen,SnakeRulesPanel,SnakeBoardView,SnakeGameScreen,SnakePlayerHUD,SnakeGameOverModal}.tsx`, `src/utils/snakeSetup.ts`, `src/utils/nativeNavigation.ts`, six `tests/snake_*.test.ts`, docs under `docs/superpowers/` (specs and plans), `public/snake&dagger.png`.

**Modified:** `src/App.tsx` (routing, hash, SNAKE_GAME branch), `src/types/ludo.ts` (`AppScreen`), `src/index.css` (`--snake-*` colours, `snake-jump-bob`, `snake-tongue`, `snake-token-hop`), `src/components/SetupModal.tsx` (third tab), `HomeScreen.tsx`, `package.json` (test chain).

## 11. Open items

- Match is **not saved/resumed**: closing or refreshing the app starts a new match from the saved setup.
- Verify on a real phone: snake animation weight, token size on small screens, tongue flick, Android back behaviour.
- Possible tuning: snake width and animation speed.
- Nothing is committed; the working tree also holds earlier uncommitted work (Android gradle files, `package-lock.json`, other modal changes).
