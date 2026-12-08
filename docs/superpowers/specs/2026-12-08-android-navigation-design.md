# Android navigation (Back / Home / Recents) — design

Status: approved by the user on 2026-12-08 (short design for a small change).

## Intent and why
On the Android build, the phone's Back button currently closes the app at once (no handling exists; routing uses
`replaceState`, so WebView history is empty), even mid-match. Home / Recents do nothing: the game keeps running
(audio, wall-clock hazard timers). The user wants the phone navigation to behave like a proper mobile game and stay
in sync with the in-game screens.

## Requirements (from the user)
- Returning from Recents/Home shows the page that was open.
- Back on the lobby (HOME): ask the user to confirm exiting the game.
- Back on page 3/4 (Pass N Play setup pages): go exactly one step back.
- Back on the board while a match runs: ask to confirm exit (existing "Do you want to exit?" dialog).

## Goals / non-goals
Goals: hardware Back handling; pause/resume on background/foreground; no behaviour change in the browser/dev server.
Non-goals: changing the "fresh start on every cold launch" rule (killed app => fresh start); iOS; new visuals beyond a
lobby "exit app?" dialog reusing existing dialog styling.
Anti-goal: Back must never close the app silently, and must never lose a match without the confirm dialog.

## Approaches
1. **`@capacitor/app` backButton + appStateChange listeners (chosen).** Official, small, works with React state.
2. Browser history (`pushState`) per screen — fragile with the hash routing / `replaceState` sync in App.tsx.
3. Native `onBackPressed` in `MainActivity.java` — cannot reach React state without a custom bridge.

## Design
- Add dependency `@capacitor/app` (v8, matches other Capacitor packages); `npx cap sync android`.
- New `src/utils/nativeNavigation.ts`:
  - pure `resolveBackAction(state)` => one of `CLOSE_TOP_MODAL | OPEN_EXIT_MATCH_CONFIRM | CLOSE_EXIT_MATCH_CONFIRM |
    LEAVE_GAME_OVER | GO_TO(screen) | OPEN_EXIT_APP_CONFIRM | CLOSE_EXIT_APP_CONFIRM` (unit tested);
  - small module-level back-handler stack + `useBackHandler(isOpen, onClose)` hook so child-screen popups
    (settings, saved games, themes, help, colour picker) register and are closed first (LIFO);
  - `useNativeNavigation(...)` hook: only on `Capacitor.isNativePlatform()`, registers `backButton` and
    `appStateChange` listeners, cleans up on unmount.
- Back priority: registered child popups > App-level popups (exit-player, game menu, exit confirm, settings) >
  screen rule. Screen rules: GAME => open exit confirm (if open, close it); game-over popup => same as its Home button;
  CLASSIC/TEAM_UP setup => existing `onBack` target; TASK_SELECTION => TEAM_UP setup; PASS_N_PLAY_SETUP => HOME;
  HOME and SPLASH => "Exit game?" dialog (Yes => `App.exitApp()`, No => stay).
- Background: on `isActive=false` while on GAME, suspend audio and record pause time; on resume shift
  `lastFreezeRelocationRef`, `lastJumpRelocationRef` and the freeze/jump respawn timestamps by the paused duration,
  resume audio. Screen/state is untouched (no reload), so the same page is shown on return.
- Cold start after the app process dies stays a fresh start (existing `resetSessionOnLaunch`).

## Constraints
Browser/dev behaviour unchanged. Existing test suite must stay green. Real-device Back/Home/Recents checks are the
user's (no emulator available to the agent).

## Left to the builder
Exact dialog copy/styling for "Exit game?", file/hook naming details, how audio suspend is wired in `soundEngine.ts`.
