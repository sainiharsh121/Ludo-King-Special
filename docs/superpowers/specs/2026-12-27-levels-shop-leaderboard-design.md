# Levels, coin rewards, theme shop, settings redesign, local leaderboard

Date: 2026-12-27 · Branch: `leaderboard` · Status: approved by owner ("haa krdo")

## Intent
Give players a reason to keep playing: a level that grows with every finished match, coins every
5 levels, and something to spend coins on (board themes). Show players and levels on a leaderboard.
Make Settings look like the rest of the game (no orange), in dark and light.

## Goals
1. **Levels.** XP at the end of every finished match (Ludo: all modes; Snakes & Ladders).
   1st place 100 XP, any other finish 30 XP. A player who exits mid-match gets nothing; bots get nothing.
   XP to go from level L to L+1 = 100 + 50·(L−1) (level 5 ≈ 700 XP ≈ 7 wins).
2. **Coin reward.** Each time the phone's owner reaches a level divisible by 5, +250 coins and a
   popup. Only the owner earns coins (friends on Pass N Play level up but do not fill the wallet).
3. **Owner.** The owner is the Home-screen profile. Seat P1 defaults to the profile name; a human seat
   whose name equals the profile name counts as the owner. The owner's XP is stored under a fixed
   key, so renaming the profile keeps the level. Other humans are stored by name (trimmed, case-insensitive).
4. **Level on Home.** Level badge and a thin XP bar next to the profile name.
5. **Theme shop.** Classic is free; Wood 500, Royal 1000, Neon 1500 coins. In the existing theme
   pickers (Pass N Play setup, Snakes page 1) locked themes show a lock and price; tapping one asks to
   confirm; not enough coins → clear message, nothing spent. Purchases are saved on the phone.
6. **Settings redesign.** Glass look in the game's blue/gold palette, dark and light mode with a toggle
   saved on the phone, no orange. Look picked from 21st.dev references shown to the owner first.
   Existing settings, rules and snake tabs keep all their behaviour.
7. **Leaderboard.** The Home dock's Leaderboard opens a list of human players who have played on this
   phone: rank, name, level, owner row highlighted. Labelled as players on this phone.

## Non-goals
- Real online leaderboard (needs a server, accounts, internet) — later, when asked.
- Locking tokens (only one token unlocked) — later, when the owner asks.
- App-wide light mode outside Settings.

## Anti-goals
- No fake "online" players or made-up names on the leaderboard.
- Never lose or double-award coins/XP (e.g. on re-render, rematch, or reopening the game-over modal).

## Approaches considered
- **Local device leaderboard now, online later (picked).** Works offline today, no cost; online can
  reuse the same level data later.
- Online leaderboard with a hosted backend now — needs accounts, server, anti-cheat; deferred.
- Leaderboard with sample online players — rejected (fake data).

## Constraints
- Offline Capacitor app; all data in `localStorage`, same pattern as `src/utils/coins.ts`.
- No raw hex in `HomeScreen.tsx` (contrast test); reuse CSS variables in `src/index.css`.
- Keep pure logic in `src/utils/*` with `tsx` tests added to `npm test`.

## Left to the builder
Exact file split, popup styling, how award-once is guarded, picker lock visuals.
