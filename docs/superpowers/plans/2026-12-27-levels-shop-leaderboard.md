# Levels, Theme Shop, Settings Redesign & Local Leaderboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players earn XP and levels from finished matches, the owner gets 250 coins every 5 levels, coins buy board themes, Settings gets a dark/light glass redesign, and the Home dock's Leaderboard lists this phone's players by level.

**Architecture:** Pure logic in `src/utils/levels.ts`, `src/utils/playerStats.ts`, `src/utils/themeShop.ts` (localStorage, same pattern as `src/utils/coins.ts`). `App.tsx` owns the coin wallet (`useCoins`) and passes coins/award/spend callbacks down. UI pieces are small components wired into existing screens.

**Tech Stack:** React 19 + TypeScript, Tailwind v4, Vite, Capacitor; tests are `tsx` scripts with `node:assert` (see `tests/bot_seating.test.ts`), each added to the `test` script in `package.json`.

**Spec:** `docs/superpowers/specs/2026-12-27-levels-shop-leaderboard-design.md`

## Global Constraints
- XP: 1st place 100, any other finish 30, exited mid-match 0, bots 0.
- XP to go from level L to L+1 = `100 + 50 * (L - 1)`. Everyone starts at level 1 with 0 XP.
- +250 coins each time the **owner** reaches a level divisible by 5 (crossing several multiples at once pays each).
- Owner = human seat whose trimmed name equals the profile name (case-insensitive). Owner XP stored under fixed key `__owner__`; others keyed by lower-cased trimmed name.
- Theme prices: classic 0 (always owned), wood 500, royal 1000, neon 1500.
- No raw hex in `src/components/HomeScreen.tsx` (enforced by `tests/contrast_acceptance.test.ts`); use CSS variables from `src/index.css`.
- No fake/online players anywhere. Leaderboard copy must say the list is players on this phone.
- `npm test` and `npx tsc --noEmit -p .` must pass after every task.
- UI copy and chrome: no decorative emoji; simple, professional; game palette only (blue stage + gold, `--ui-arcade-*`). Profile avatar emoji are user content and stay.
- Settings opens as a bottom sheet attached to the bottom edge (card form, rounded top, max ~85% height, scrolls inside), never full screen; backdrop tap and Back close it.

## Review Focus
- Game-over shown twice (rematch, reopening the modal, resuming a saved finished game) → XP/coins awarded once per match. Test in Task 4 (`awardOnce` guard).
- Profile renamed after earning XP → level kept (owner key). Test in Task 2.
- Two humans with the same name in one match → counted as one player, gets the better result once. Test in Task 2.
- Buying with too few coins, or buying an already-owned theme → nothing spent. Test in Task 3.
- Corrupt localStorage values → fall back to empty stats/owned list, never crash. Tests in Tasks 2 and 3.

---

### Task 1: Level math

**Files:**
- Create: `src/utils/levels.ts`
- Test: `tests/levels.test.ts`
- Modify: `package.json` (append `&& tsx tests/levels.test.ts` to `test`)

**Interfaces:**
- Produces:
  - `xpToNext(level: number): number`
  - `levelInfo(totalXp: number): { level: number; xpIntoLevel: number; xpForNext: number }`
  - `matchXp(rank: number | null, exited: boolean): number`
  - `levelRewardCoins(oldLevel: number, newLevel: number): number`
  - `LEVEL_REWARD_EVERY = 5`, `LEVEL_REWARD_COINS = 250`

- [ ] **Step 1: Write the failing test** `tests/levels.test.ts`:
  - `xpToNext(1) === 100`, `xpToNext(2) === 150`, `xpToNext(5) === 300`
  - `levelInfo(0)` → `{ level: 1, xpIntoLevel: 0, xpForNext: 100 }`; `levelInfo(99).level === 1`; `levelInfo(100)` → `{ level: 2, xpIntoLevel: 0, xpForNext: 150 }`; `levelInfo(700).level === 5`; `levelInfo(-5).level === 1`; `levelInfo(NaN).level === 1`
  - `matchXp(1,false) === 100`, `matchXp(2,false) === 30`, `matchXp(4,false) === 30`, `matchXp(null,false) === 30`, `matchXp(1,true) === 0`
  - `levelRewardCoins(4,5) === 250`, `levelRewardCoins(5,6) === 0`, `levelRewardCoins(4,11) === 500`, `levelRewardCoins(5,5) === 0`
- [ ] **Step 2:** Run `npx tsx tests/levels.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement the four functions in `src/utils/levels.ts` (loop subtracting `xpToNext` for `levelInfo`; invalid/negative XP treated as 0).
- [ ] **Step 4:** Run `npx tsx tests/levels.test.ts` → all PASS.
- [ ] **Step 5:** Add to `package.json` test script; commit `feat: level math`.

### Task 2: Player stats storage

**Files:**
- Create: `src/utils/playerStats.ts`
- Test: `tests/player_stats.test.ts` (mock `localStorage` with a Map, as `tests/lobby_page2.test.ts` does)
- Modify: `package.json`

**Interfaces:**
- Consumes: `levelInfo`, `matchXp`, `levelRewardCoins` (Task 1)
- Produces:
  - `type MatchSeat = { name: string; rank: number | null; exited: boolean; isBot: boolean }`
  - `type PlayerRecord = { name: string; xp: number; games: number; wins: number }`
  - `STATS_STORAGE_KEY = 'ludo_player_stats'`, `OWNER_KEY = '__owner__'`
  - `loadStats(): Record<string, PlayerRecord>`
  - `recordMatch(seats: MatchSeat[], ownerName: string): { ownerLevelBefore: number; ownerLevelAfter: number; coinsEarned: number; ownerPlayed: boolean }` — saves.
  - `getOwnerLevel(ownerName: string): ReturnType<typeof levelInfo>`
  - `getLeaderboard(ownerName: string): { name: string; level: number; xp: number; isOwner: boolean }[]` — sorted by xp desc, then name.

- [ ] **Step 1: Write the failing test:**
  - owner wins vs bot: `recordMatch([{name:'Admin',rank:1,exited:false,isBot:false},{name:'Bot',rank:2,exited:false,isBot:true}], 'Admin')` → owner xp 100, `loadStats()` has no bot entry, `games 1, wins 1`
  - name match is case/space-insensitive: seat `' admin '` with owner `'Admin'` counts as owner
  - friend `'Ravi'` rank 1 gets 100 under key `'ravi'`; owner rank 2 gets 30
  - exited seat gets 0 XP but `games` +1
  - level 4→5 crossing: preload owner xp 690, owner wins → `coinsEarned === 250`, `ownerLevelAfter === 5`; a friend crossing level 5 → `coinsEarned === 0`
  - rename: after owner earns XP as `'Admin'`, `getOwnerLevel('Harsh')` returns the same level and `getLeaderboard('Harsh')` shows name `'Harsh'` with `isOwner: true`
  - duplicate names in one match (`'Ravi'` twice, ranks 1 and 3) → `'ravi'` gets 100 once, `games` +1
  - owner not in match → `ownerPlayed === false`, `coinsEarned === 0`
  - corrupt storage (`'{bad'`) → `loadStats()` returns `{}`
  - `getLeaderboard` order: highest xp first
- [ ] **Step 2:** Run `npx tsx tests/player_stats.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `src/utils/playerStats.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Add to `package.json`; commit `feat: player stats and owner level`.

### Task 3: Theme shop logic

**Files:**
- Create: `src/utils/themeShop.ts`
- Test: `tests/theme_shop.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces:
  - `THEME_PRICES: Record<BoardTheme, number>` = `{ classic: 0, wood: 500, royal: 1000, neon: 1500 }`
  - `OWNED_THEMES_STORAGE_KEY = 'ludo_owned_themes'`
  - `loadOwnedThemes(): BoardTheme[]` (always includes `'classic'`)
  - `isThemeOwned(theme: BoardTheme): boolean`
  - `buyTheme(theme: BoardTheme, balance: number): { ok: boolean; balance: number; reason?: 'owned' | 'not-enough' }` — on ok saves ownership; caller persists the new balance through `useCoins`.

- [ ] **Step 1: Write the failing test:** fresh → owned `['classic']`; `buyTheme('wood', 400)` → `{ ok:false, balance:400, reason:'not-enough' }` and not owned; `buyTheme('wood', 600)` → `{ ok:true, balance:100 }` and owned; buying wood again → `{ ok:false, balance:…, reason:'owned' }`; `buyTheme('classic', 0).reason === 'owned'`; corrupt storage → `['classic']`; unknown stored ids are dropped.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (use `spendCoins` from `src/utils/coins.ts`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Add to `package.json`; commit `feat: theme shop logic`.

### Task 4: Award XP and coins at game over

**Files:**
- Create: `src/components/LevelUpModal.tsx`
- Create: `src/utils/awardOnce.ts`
- Modify: `src/App.tsx`, `src/components/SnakeGameScreen.tsx`, `src/components/PassNPlayClassicSetupScreen.tsx`, `src/components/PassNPlayTeamUpSetupScreen.tsx`, `src/utils/snakeSetup.ts`
- Test: `tests/award_once.test.ts`

**Interfaces:**
- Consumes: `recordMatch`, `MatchSeat` (Task 2); `useCoins().addCoins` (existing)
- Produces:
  - `createAwardGuard(): (matchId: string) => boolean` — returns true only the first time an id is seen.
  - `<LevelUpModal open: boolean; level: number; coins: number; onClose: () => void />`
  - `SnakeGameScreen` new prop `onMatchFinished(seats: MatchSeat[]): void`

- [ ] **Step 1: Write the failing test** `tests/award_once.test.ts`: guard returns `true` for `'m1'`, `false` for `'m1'` again, `true` for `'m2'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `createAwardGuard`. **Step 4:** Run → PASS.
- [ ] **Step 5:** In `App.tsx`, give every started match an id (set in the match-start handlers, e.g. `handleStartPassNPlayMatch`, rematch, and Snakes start). When `phase` becomes `'GAME_OVER'`, if the guard accepts the id, map `players` to `MatchSeat` (`isBot: p.isAi`, `exited: !p.isActive`), call `recordMatch(seats, loadAdminProfile().name)`, `addCoins(result.coinsEarned)` when > 0, and open `LevelUpModal` when `ownerLevelAfter > ownerLevelBefore`. A resumed saved game that is already over must not award (its id is new only if the guard never saw it; mark resumed-finished games as seen).
- [ ] **Step 6:** `SnakeGameScreen` calls `onMatchFinished` once when `finalState.status === 'finished'` (ranks from `game.winners`, `exited` from `p.left`, `isBot: false`); App handles it the same way as Ludo.
- [ ] **Step 7:** Seat P1's default name becomes the profile name in the classic and team-up setups and in `snakeSetup` defaults (only when the user hasn't typed a name).
- [ ] **Step 8:** Run `npm test` and `npx tsc --noEmit -p .` → pass. Manually: finish a Vs Computer game in the browser and confirm XP saved (`localStorage.ludo_player_stats`).
- [ ] **Step 9:** Commit `feat: award XP and level coins at game over`.

### Task 5: Level badge on Home + Leaderboard screen

**Files:**
- Create: `src/components/LeaderboardModal.tsx`
- Modify: `src/components/HomeScreen.tsx`, `tests/lobby_page2.test.ts`

**Interfaces:**
- Consumes: `getOwnerLevel`, `getLeaderboard` (Task 2)
- Produces: `<LeaderboardModal open: boolean; ownerName: string; onClose: () => void />`

- [ ] **Step 1:** Extend `tests/lobby_page2.test.ts`: HomeScreen source uses `getOwnerLevel` and `LeaderboardModal`, and no longer contains `jald hi milega`.
- [ ] **Step 2:** Run `npx tsx tests/lobby_page2.test.ts` → FAIL.
- [ ] **Step 3:** In HomeScreen, under the profile name show `Lv N` and a thin XP bar (`xpIntoLevel / xpForNext`, gold fill via `--ui-arcade-g2`). Leaderboard dock item opens `LeaderboardModal` instead of the toast. Re-read level when Settings closes and on mount.
- [ ] **Step 4:** `LeaderboardModal`: glass panel matching the dock, title "Leaderboard", subtitle "Players on this phone", rows: rank, name, `Lv N`; owner row highlighted; empty state "Play a match to get on the board". Back button closes it (`useBackHandler`).
- [ ] **Step 5:** Run `npm test`, `npx tsc --noEmit -p .`, and screenshot Home + leaderboard with a headless Chrome harness (as done for the dock) → check visually.
- [ ] **Step 6:** Commit `feat: level badge and local leaderboard`.

### Task 6: Locked themes in the theme pickers

**Files:**
- Modify: `src/components/PassNPlaySetupScreen.tsx`, `src/components/SnakePage1Screen.tsx`, `src/App.tsx`

**Interfaces:**
- Consumes: `THEME_PRICES`, `isThemeOwned`, `buyTheme` (Task 3); App's `useCoins`
- Produces: both screens get props `coins: number; onBuyTheme: (theme: BoardTheme) => 'ok' | 'owned' | 'not-enough'`

- [ ] **Step 1:** In App, `onBuyTheme` runs `buyTheme(theme, coins)`; on ok persists via `spendCoins(price)` (existing hook) so the header updates.
- [ ] **Step 2:** In both pickers, an unowned theme shows a lock and its coin price; tapping opens a confirm ("Buy Royal Sapphire for 1,000 coins?"); on `'ok'` select it and toast "Unlocked"; on `'not-enough'` toast "Need N more coins"; nothing is selected or spent otherwise. Selecting an owned theme works as today.
- [ ] **Step 3:** `npm test`, `npx tsc --noEmit -p .`, browser check with 0 coins and with enough coins (set `localStorage.ludo_coins`).
- [ ] **Step 4:** Commit `feat: buy board themes with coins`.

### Task 7: Settings redesign (dark/light, no orange)

**Files:**
- Modify: `src/components/SetupModal.tsx`, `src/index.css`
- Create: `src/utils/uiMode.ts` (`loadSettingsMode(): 'dark' | 'light'`, `saveSettingsMode(mode)`, key `ludo_settings_mode`)

- [ ] **Step 1:** Search 21st.dev (`find`, type `component`) for "mobile settings screen", "settings toggle list", "segmented tabs"; `show` the 3–5 real matches to the owner and wait for their pick. Take structure only; keep the game's blue/gold tokens.
- [ ] **Step 2:** Add light-mode tokens for the settings panel in `src/index.css` (`--settings-*` for surface, text, muted, border, accent) under a `[data-settings-mode="light"]` selector and dark defaults.
- [ ] **Step 3:** Rebuild `SetupModal` as a bottom sheet (slides up 200ms, drag-handle bar, rounded top 24px, `max-h-[85%]`, inner scroll). Group options into cards with small section headings: Profile (photo/avatar, name), Sound & Display (sound, Dark/Light toggle saved via `uiMode.ts`), Game Rules, Snakes & Ladders — tabs kept only if they still help. Compact rows: label left, control right. Remove decorative emoji and orange/amber fills. Keep every existing control, test id and aria-label.
- [ ] **Step 4:** Run `npm test` (incl. `custom_settings`, `contrast_acceptance`) and `npx tsc --noEmit -p .`; screenshot dark and light → check readability; run 21st `check` on `SetupModal.tsx` and fix what applies.
- [ ] **Step 5:** Commit `feat: settings redesign with dark and light mode`.
