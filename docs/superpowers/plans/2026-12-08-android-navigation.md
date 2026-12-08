# Android Navigation (Back / Home / Recents) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the phone's Back button, Home and Recents behave properly in the Capacitor Android build and stay in sync with the game screens.

**Architecture:** Pure decision logic (`navigationRules.ts`, no Capacitor import, unit-tested with `tsx`) + a LIFO back-handler stack that popups register into + one native hook (`useNativeNavigation.ts`) that connects `@capacitor/app` `backButton` / `appStateChange` to App.tsx. Pause on background freezes audio and shifts the wall-clock hazard timers.

**Tech Stack:** React 19, TypeScript, Capacitor 8 (`@capacitor/app`), tests run with `tsx` (plain `check()` scripts, see `tests/lobby_page2.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-08-android-navigation-design.md`

## Global Constraints
- Dependency: `@capacitor/app` `^8.x` (same major as `@capacitor/core ^8.6.0`); run `npx cap sync android` after install.
- Browser / `npm run dev` behaviour must not change: native listeners only when `Capacitor.isNativePlatform()`.
- Cold start after the app process dies stays a fresh start (`resetSessionOnLaunch` untouched).
- Exit-match dialog is the existing "Do you want to exit?" (No / Yes); the new app-exit dialog reuses the same markup and uses the title "Exit game?" with No / Yes.
- Back priority: registered popups first, then screen rule. Back must never close the app without the "Exit game?" dialog.
- `package.json` already has unrelated uncommitted edits: when committing it, stage only the `@capacitor/app` line (`git add -p package.json`). Never `git add -A` (many unrelated modified assets).

## Review Focus
- Back pressed twice quickly on HOME: second press while the "Exit game?" dialog is open must close it (No), not stack a second dialog.
- Back while the game menu is open on the board closes the menu only; it must not also open the exit confirm.
- Back on GAME with `isGameOverOpen` must act like the Game Over Home button (leave the match), not open the exit confirm over the celebration.
- Back from Vs Computer Classic setup goes to HOME; Pass N Play Classic setup goes to page 3 (`PASS_N_PLAY_SETUP`).
- Resume after a long background: hazard respawn/relocation clocks must not fire all at once (shifted by the paused time); a resume without a prior pause shifts by 0.

---

### Task 1: Pure navigation rules + back-handler stack

**Files:**
- Create: `src/utils/navigationRules.ts`
- Create: `tests/android_navigation.test.ts`
- Modify: `package.json` (append `&& tsx tests/android_navigation.test.ts` to the `test` script)

**Interfaces:**
- Produces (`navigationRules.ts`, imports only `AppScreen`, `GameMode` types from `../types/ludo`):
  - `type BackAction = { type: 'OPEN_EXIT_APP_CONFIRM' } | { type: 'OPEN_EXIT_MATCH_CONFIRM' } | { type: 'LEAVE_GAME_OVER' } | { type: 'GO_TO'; screen: AppScreen }`
  - `resolveBackAction(s: { screen: AppScreen; gameMode: GameMode; isGameOverOpen: boolean }): BackAction`
  - `pushBackHandler(fn: () => void): () => void` (registers on top of the stack, returns an unregister function)
  - `runTopBackHandler(): boolean` (calls the most recently registered handler, returns `true` if one ran)
  - `shiftTimes(times: number[], deltaMs: number): number[]` (adds `max(0, deltaMs)` to every entry)

- [ ] **Step 1: Write the failing test** `tests/android_navigation.test.ts` in the `check()` style of `tests/lobby_page2.test.ts`, asserting:
  - `resolveBackAction` returns `{type:'OPEN_EXIT_APP_CONFIRM'}` for `SPLASH` and `HOME`; `{type:'GO_TO',screen:'HOME'}` for `PASS_N_PLAY_SETUP`; `GO_TO PASS_N_PLAY_SETUP` for `PASS_N_PLAY_CLASSIC_SETUP` with `PASS_N_PLAY` and `GO_TO HOME` with `VS_COMPUTER`; `GO_TO PASS_N_PLAY_SETUP` for `PASS_N_PLAY_TEAM_UP_SETUP`; `GO_TO PASS_N_PLAY_TEAM_UP_SETUP` for `TEAM_UP_TASK_SELECTION`; for `GAME` `{type:'OPEN_EXIT_MATCH_CONFIRM'}` and with `isGameOverOpen:true` `{type:'LEAVE_GAME_OVER'}`.
  - stack: after pushing A then B, `runTopBackHandler()` calls only B and returns true; after B's unregister, it calls A; with an empty stack it returns `false`; unregistering twice is harmless.
  - `shiftTimes([100,200], 50)` equals `[150,250]`; `shiftTimes([100], -5)` equals `[100]`; `shiftTimes([], 9)` equals `[]`.
- [ ] **Step 2: Run** `npx tsx tests/android_navigation.test.ts` — expect FAIL (module not found).
- [ ] **Step 3: Implement** `navigationRules.ts` with the signatures above; the stack is a module-level array.
- [ ] **Step 4: Run** the test — expect all PASS. Also add it to the `test` script in `package.json`.
- [ ] **Step 5: Commit** `src/utils/navigationRules.ts tests/android_navigation.test.ts` + the script line of `package.json` (`git add -p`): `feat: pure Android back-navigation rules and handler stack`.

### Task 2: Install `@capacitor/app` and the hooks

**Files:**
- Modify: `package.json`, `package-lock.json` (dependency), `android/` (via cap sync)
- Create: `src/utils/useBackHandler.ts`
- Create: `src/utils/useNativeNavigation.ts`

**Interfaces:**
- Consumes: `pushBackHandler`, `runTopBackHandler`, `resolveBackAction`, `BackAction` from Task 1.
- Produces:
  - `useBackHandler(active: boolean, onBack: () => void): void` — while `active`, registers `onBack` on the stack (latest `onBack` via ref; unregisters on cleanup/inactive).
  - `useNativeNavigation(opts: { getBackState: () => { screen: AppScreen; gameMode: GameMode; isGameOverOpen: boolean }; onBackAction: (a: BackAction) => void; onPause: () => void; onResume: (pausedMs: number) => void }): void`

- [ ] **Step 1:** `npm install @capacitor/app@^8` then `npx cap sync android`; expect "Found 1 Capacitor plugin for android: @capacitor/app".
- [ ] **Step 2: Implement `useBackHandler`** in `src/utils/useBackHandler.ts` (effect keyed on `active`).
- [ ] **Step 3: Implement `useNativeNavigation`** in `src/utils/useNativeNavigation.ts`. No-op unless `Capacitor.isNativePlatform()` (from `@capacitor/core`). `App.addListener('backButton', …)`: if `runTopBackHandler()` ran, stop; otherwise `onBackAction(resolveBackAction(getBackState()))`. `App.addListener('appStateChange', ({isActive}) => …)`: on `false` store `Date.now()` and call `onPause`; on `true` call `onResume(Date.now() - storedPauseTime)` only if a pause time was stored. Listener handles are awaited and removed on cleanup (handle the promise resolving after unmount).
- [ ] **Step 4: Run** `npx tsc --noEmit` — expect no errors.
- [ ] **Step 5: Commit** hooks + `package-lock.json` + the `@capacitor/app` line of `package.json` (`git add -p`) + any `android/` files cap sync changed (`capacitor.settings.gradle`, `capacitor.build.gradle`): `feat: add @capacitor/app and native navigation hooks`.

### Task 3: Wire App.tsx (back actions, exit-app dialog, app-level popups)

**Files:**
- Modify: `src/App.tsx`

**Interfaces:** Consumes Tasks 1-2.

- [ ] **Step 1:** Add state `isExitAppOpen` (bool). Add an "Exit game?" dialog next to the existing exit-confirm block (same markup, title "Exit game?"); Yes calls `CapApp.exitApp()` (import `App as CapApp` from `@capacitor/app`), No closes it.
- [ ] **Step 2:** Register app-level popups with `useBackHandler`: `isExitAppOpen` → close; `isExitConfirmOpen` → `handleCancelExit`; `isGameMenuOpen` → close menu; `isExitPlayerOpen && currentScreen==='GAME'` → close; `isSetupOpen` → close (SetupModal may also self-register in Task 4 — register in only one place: here for these four App-level ones, not inside the components).
- [ ] **Step 3:** Call `useNativeNavigation` with `getBackState` returning current `{screen: currentScreen, gameMode, isGameOverOpen}` (read through a ref refreshed each render so the listener never sees stale state) and `onBackAction` that executes: `OPEN_EXIT_APP_CONFIRM` → `setIsExitAppOpen(true)`; `OPEN_EXIT_MATCH_CONFIRM` → `setIsExitConfirmOpen(true)`; `LEAVE_GAME_OVER` → the same body as GameOverModal's `onHome` at `src/App.tsx` (~line 1725; extract it into a `handleGameOverHome` function and use it in both places); `GO_TO` → `setCurrentScreen(screen)`. Leave `onPause`/`onResume` as empty stubs (Task 5).
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npm test` — expect green.
- [ ] **Step 5: Commit** `src/App.tsx` only if its pre-existing uncommitted edits are acceptable to include; otherwise `git add -p`. Message: `feat: route Android back button through game screens`.

### Task 4: Register child-screen popups

**Files:**
- Modify: `src/components/SetupUI.tsx` (`Modal`), `src/components/SavedGamesModal.tsx`, `src/components/ThemesModal.tsx`, `src/components/FreeCoinsModal.tsx`, `src/components/SpinWheelModal.tsx`, `src/components/PassNPlayTeamUpSetupScreen.tsx` (help modal `showHelpModal`, colour picker `activePickerPlayer`), `src/components/PassNPlayClassicSetupScreen.tsx` (colour-picker/inline popups, if any)

**Interfaces:** Consumes `useBackHandler(active, onBack)` from Task 2.

- [ ] **Step 1:** In each component call `useBackHandler(isOpen, onClose)` (for `Modal` in SetupUI: `useBackHandler(true, onClose)`, since it only mounts while open; for TeamUp: `useBackHandler(showHelpModal, () => setShowHelpModal(false))` and `useBackHandler(activePickerPlayer !== null, () => setActivePickerPlayer(null))`). Hooks must be called before any early `return null`.
- [ ] **Step 2:** `grep -rn "isOpen\|onClose" src/components` for any other popup missed; register it too (not `SetupModal`/`ExitPlayerModal`/`GameOverModal` — handled in Task 3).
- [ ] **Step 3: Run** `npx tsc --noEmit` and `npm test` — expect green.
- [ ] **Step 4: Commit** the touched components: `feat: popups close first on Android back`.

### Task 5: Pause on background, resume on return

**Files:**
- Modify: `src/utils/soundEngine.ts`, `src/App.tsx`
- Test: extend `tests/android_navigation.test.ts` only with what is pure (`shiftTimes` already covered in Task 1)

**Interfaces:** Produces `soundEngine.suspend(): void` and `soundEngine.resume(): void` (call `ctx.suspend()` / `ctx.resume()` when a context exists; swallow rejections; no-op without a context).

- [ ] **Step 1:** Add `suspend` / `resume` to `SoundEngine` (public methods).
- [ ] **Step 2:** In App.tsx `onPause`: `soundEngine.suspend()`. `onResume(pausedMs)`: `soundEngine.resume()`; if `currentScreen === 'GAME'` and phase is not `GAME_OVER`: add `pausedMs` to `lastFreezeRelocationRef.current` and `lastJumpRelocationRef.current`, and `setFreezeStarRespawnTimes(t => shiftTimes(t, pausedMs))`, `setJumpIconRespawnTimes(t => shiftTimes(t, pausedMs))`. Read `currentScreen`/`phase` from refs (phase has `phaseRef`; add a screen ref if needed).
- [ ] **Step 3: Run** `npx tsc --noEmit`, `npm test`, `npm run build`, then `npx cap sync android` — expect all to succeed.
- [ ] **Step 4: Headless sanity (browser):** `npm run dev`, open the app, confirm splash → lobby → Pass N Play page 3 → page 4 still works with the on-screen back arrows and no console errors (native listeners are skipped in the browser).
- [ ] **Step 5: Commit** `feat: pause audio and hazard clocks while the app is in the background`.

### Task 6: Hand over for on-device check

- [ ] **Step 1:** Report to the user what to test on the phone after `npm run build && npx cap sync android` and rebuilding in Android Studio: (a) Back on lobby → "Exit game?" Yes closes app, No stays; (b) Back on page 4 → page 3 → lobby; (c) Back on board → exit confirm; Back again closes the confirm; (d) Back with a popup open closes only the popup; (e) Home → return later shows the same page, sounds paused meanwhile, freeze/jump icons not jumping together.
