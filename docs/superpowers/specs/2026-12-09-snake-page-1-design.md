# snake_page_1 — Snakes & Ladders setup page (design)

Status: approved by the user in conversation (2026-12-09). Size: small change.

## Intent
Tapping the **Snakes & Ladders** tile on the lobby (today it only shows a
"coming soon" toast) should open a new setup page, `snake_page_1`. It is the
Snakes & Ladders equivalent of the Pass N Play setup pages: one page, boxes
stacked top to bottom, ending with a Play button.

## Page layout (top to bottom)
1. Header row: **Back** button (returns to HOME), title, sound toggle.
2. **Theme** box — pick a board theme (same four themes as Pass N Play).
3. **Token** box — pick one token style (pin, disc, hammer, top, ninja) used by all players.
4. **Total players** box — 2 / 3 / 4.
5. **Token colours** box — the same 9-colour tap grid as the Pass N Play
   players page: tap colours to assign them to Player 1..N in order (tap a
   chosen colour to un-pick it; when full, a tap replaces the active player's
   colour). Each player gets a distinct colour; Play stays disabled until
   exactly N colours are chosen.
6. **Play** button at the bottom.

## Goals
- Look and feel identical to the existing Pass N Play setup pages
  (`SetupShell`, `GlassPanel`, `SectionHeader`, `PrimaryButton` from `SetupUI.tsx`).
- Selections persist across launches via localStorage (own `ludo_snake_*` keys,
  not shared with Pass N Play).
- Back button and Android hardware Back both go to HOME.

## Non-goals
- No Snakes & Ladders board, dice flow or game engine yet (next page).
- No bots / computer players, no player names, no saved games.
- No changes to Pass N Play screens or their behaviour.

## Anti-goals
- Must not regress Pass N Play, lobby tests, or the existing Android navigation work.

## Constraints
- Many uncommitted changes already exist in `App.tsx` and components; keep the
  edit surface there minimal (new screen id, one route branch, tile onClick).
- Screen/hash name is `snake_page_1`; component file `SnakePage1Screen.tsx`.

## Approaches considered
- **A (chosen): new standalone component built on the `SetupUI` primitives.**
  Does not touch Pass N Play files.
- B: copy-paste Pass N Play pages — ~900 duplicated lines. Rejected.
- C: refactor Pass N Play into shared sections first — risky with the pending
  uncommitted changes. Rejected for now; can be done later.

## Decisions made by me (open to correction)
- Single token style shared by all players; colours are per player and unique
  (9-colour grid mirrors the Pass N Play players page, per the user's "jaise
  pass and play ke andar hota hai").
- Human players only (2–4).
- **Play** saves the selections and shows a toast ("board comes next") until the
  game page exists; it then becomes the navigation to that page.
- Reuse theme list, token list and colour palette from the Pass N Play code
  rather than redefine them where cheap to do so.

## Left to the builder
- Exact component decomposition, spacing and responsive tweaks.
- Whether small shared bits (token option, colour swatch) are exported from the
  existing files or re-declared locally.
- Test file (`tests/snake_page_1.test.ts`) in the same source-regex style as
  existing tests, covering: tile opens the screen, Back goes HOME, 2/3/4 players
  adjust colour rows, Play wired.
