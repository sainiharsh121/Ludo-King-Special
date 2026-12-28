# Ludo: Version 1.3 — Status Report

> **Document Location:** `session-compact/version1.3.md`
> **Release Version:** 1.3.0 (`package.json`, Android `versionName` 1.3.0 / `versionCode` 6, splash badge `v1.3.0`)
> **Git Repository:** `https://github.com/sainiharsh121/Ludo-King-Special.git`
> **Date:** 2026-12-28, `main` at `92ee991` (PR #1 merged)
> **Workspace:** `D:\ludo_new`
> **Covers:** everything after 1.2.9 (2026-11-10). Earlier history: `version1.2.md`.
> **Status:** all 35 test files pass, web build and debug APK build succeed.

The 1.3.0 version number was set on 2026-12-25. Sections 7 to 10 were added after that without a new version number.

---

## 1. Summary

| Area | What is new since 1.2.9 |
|---|---|
| Modes | Snakes & Ladders (3 boards), Vs Computer with a smarter bot |
| Gameplay | New dice rules, pair rule, Exit Player, more custom rules |
| Animation | One smooth motion engine for all token moves, iced frozen tokens |
| Progress | Levels and XP, coin rewards, theme shop, leaderboard for this phone |
| Screens | Rebuilt lobby and setup pages, glass dock, new Settings sheet |
| Android | Back button handling, new launcher icons |

## 2. Lobby and setup pages (2026-12-07 to 12-08)

- New dark board-pattern background. The splash screen opens on every launch.
- The lobby has three modes: **Pass N Play**, **Snakes & Ladders** and **Vs Computer**. Online, Friends and Team Up are no longer lobby tiles.
- Pass N Play setup pages rebuilt on shared parts in `SetupUI.tsx`.
- Leaving a match returns to Pass N Play setup; Vs Computer returns to the lobby.
- Golden shield image on safe tiles instead of the star outline.
- **Exit Player** in the in-game 3-dot menu: one player can leave and the match continues. Hidden in Vs Computer.

## 3. Custom rules (`src/utils/customSettings.ts`)

- Token opens on: 6 only (default), 1 or 6, 5 only, or 1 only.
- Freeze, red jump and yellow jump can each be switched off or set from 0 to 10. Defaults: 4 freeze, 2 red, 2 yellow.
- **Yellow jump** only goes forward 1-5. **Red jump** goes forward or backward 1-5.
- Powers no longer appear under tokens or on top of each other.
- Speed per cell: 0.75x = 333 ms, 1x = 250 ms (default), 2x Turbo = 50 ms. Old saved speeds are converted.

## 4. Snakes & Ladders (2026-12-09, updated 12-24)

Full build notes are in `ss_summary1.md`. **The rules and boards below replace the older values there.**

| Board | Snakes | Ladders | Powers | Snake heads |
|---|---|---|---|---|
| Moving Snakes | 8 | 6 | 3 freeze, 2 red jump | move |
| Classic | 8 | 8 | none | fixed |
| Snake Pit | 12 | 6 | 3 freeze, 3 red jump | move |

Default rules (`src/snake/rules.ts`, storage key `ludo_snake_rules_v2`):
- A **1** is needed to enter the board.
- Exact roll needed to finish; no extra turn on a 6; a third six in a row is void.
- The first winner ends the match.
- Snake heads move every 10 rounds.
- A snake also bites after a Red Jump lands on its head, and when a moving head lands on a token.

## 5. Dice, bot and pair rule (2026-12-24 to 12-25)

**Dice** (`src/utils/kindDice.ts`, shared by all modes):
- After 2 rolls without a six, one comes on the 3rd or 4th roll.
- With every token still waiting, the opening number comes by the 3rd roll.
- In the finish row, the winning number comes on roll 3, 4 or 5.
- A six right after a six is a plain 1/6. Ludo never gives three sixes in a row.
- This replaces the +5% / +12% / +18% six boost described in `version1.2.md`.

**Bot** (`src/utils/botAI.ts`): expectiminimax search. It takes captures, avoids danger and avoids freeze stars. In the test run it beat a random player in 97% of games and the old bot in 57%.

**Bot seats** (`src/utils/botSeating.ts`): bots are named automatically (Bot, or Bot 1-3). The first player sits bottom-right. With 2 players and 2 bots the turn order is player, bot, player, bot.

**Pair rule** (Ludo):
- Landing on two tokens of the same player captures nothing; the opponent shares the box.
- If one token of that pair then moves away, the token left with the opponent is killed.
- With three tokens, two stay behind as a pair and nothing is killed. Safe boxes are exempt.

## 6. Animation (2026-12-25 to 12-27)

- `tokenMotion.ts` and `SmoothToken.tsx` drive all token moves in both games: hops, unlock jump, capture rewind, ladder and snake slides.
- Unlock has a high arc, a landing squash and a colour ring on the start cell.
- Fixed the screen zoom/shake while a token was moving.
- Capture rewind is one continuous glide.
- Frozen tokens look iced (`FrozenIce.tsx`), melt when they thaw and shatter when killed.

## 7. Levels, XP and coins (2026-12-27)

- Finished match: **100 XP** for 1st place, **30 XP** for any other finish, **0** for leaving. Bots earn nothing.
- Level L to L+1 needs `100 + 50 x (L - 1)` XP.
- The phone's owner gets **250 coins** at every 5th level, with a level-up card. Other players gain XP but no coins.
- Seat 1 is the owner and follows the Home profile name, so renaming keeps XP and coins.
- Each match is awarded only once (`awardOnce.ts`).
- The home screen shows the level, an XP bar and the coin balance.

## 8. Theme shop (2026-12-28)

- Prices: Classic free, Wood 500, Royal 1000, Neon 1500 coins.
- Locked themes show their price. Without enough coins the picker shows how many more are needed and Buy is disabled.
- The chosen board theme is remembered after a restart.
- Tokens are not locked or sold yet.

## 9. Leaderboard (2026-12-27)

- Opens from the home dock. Shows players who played on this phone, sorted by XP, with the owner highlighted.
- **Not online:** there is no server or account system.

## 10. Settings redesign (2026-12-28)

- Opens as a bottom sheet (`BottomSheet.tsx`, shared with the leaderboard) with three tabs: General, Ludo Rules, Snake & Ladder.
- Dark and light mode for the Settings sheet only, not the whole app. No orange.
- Fits small phones, landscape and tablets (max 560 px wide).
- **Fixed:** on desktop the sheets opened over the whole browser window. They now stay inside the phone frame (`MobileFrame.tsx`).

## 11. Saved data (localStorage)

| Key | Holds |
|---|---|
| `ludo_player_stats` | XP, games and wins per player |
| `ludo_coins` | Coin balance |
| `ludo_owned_themes`, `ludo_board_theme` | Bought themes, chosen theme |
| `ludo_settings_mode` | Settings dark or light mode |
| `ludo_admin_profile` | Owner name and picture |
| `ludo_custom_rules`, `ludo_snake_rules_v2` | Rules for each game |

All of it lives only on the phone. Uninstalling the app or clearing its data deletes it.

## 12. Build and test

```
npm test                  # all 35 test files
npm run build             # web build into dist/
npx cap sync android      # copy dist/ into the Android project
cd android
.\gradlew assembleDebug   # debug APK (needs JAVA_HOME)
```

- APK: `android/app/build/outputs/apk/debug/app-debug.apk`
- **Always build and sync before making an APK.** Otherwise it contains the old screens.
- Files named `Screenshot_*` in `public/` are kept out of the web build and the APK.

## 13. Open items

- Settings and Leaderboard were checked in Chrome at 1366x768, 360x800, 320x568 and 800x360, not on a connected phone.
- The other popups were not checked one by one inside the desktop phone frame.
- Online leaderboard: needs a server and accounts.
- Token shop: planned for later.
- Snakes & Ladders matches are not saved; closing the app loses the match.
- Play Store needs a signed release build (AAB). Only a debug APK exists now.
