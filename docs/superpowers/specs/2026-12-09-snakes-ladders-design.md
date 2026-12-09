# Snakes & Ladders mode — design

Status: draft for the user's approval (2026-12-09). Size: a project, built as three plans in this order:
1. Engine + boards + rules config (no UI), 2. Settings tab + `snake_page_2` (board selection), 3. Game screen.

## Intent
A Snakes & Ladders game for 2-4 players on one device (pass-and-play), reached from the lobby tile.
Flow: Lobby -> `snake_page_1` (theme, token, players, colours, names; already built)
-> Play -> `snake_page_2` (choose a board) -> Start -> game screen.
The user wants to be able to change the rules later, so every rule is a setting, kept in its own
Snakes & Ladders section of Settings, separate from the Ludo custom rules.

## Goals
- Correct, fully tested rules engine (pure functions, injected RNG) covering the user's edge-case table.
- Three boards that really differ (see Boards).
- Rule toggles stored separately from Ludo's, editable in Settings.
- Same look and feel as the existing setup pages.

## Non-goals (for now)
Bots, saved games, online play, a 4th board, ladders that move, Back-to-start variants beyond the toggles below.

## Anti-goals
- Must not change Pass N Play / Ludo behaviour or their stored settings (`ludo_custom_rules` stays untouched).
- No game logic inside `App.tsx` (it is already ~1800 lines with unrelated pending changes).

## Core rules (the same for 2, 3 and 4 players)
- 10x10 board. Square 1 bottom-left, 10 bottom-right, 11 above 10, 100 top-left.
  `row=(n-1)//10`; `col=(n-1)%10` when row is even, else `9-(n-1)%10`.
- One die (1-6), forward only. Landing on a ladder base climbs to its top; on a snake head slides to its tail.
- Only the final landing square counts. Landing on a ladder top or a snake tail does nothing. No extra move on a ladder top.
- At most one jump per move; a jump never chains into another jump.
- A ladder that ends on 100 also wins.
- Two tokens may share a square; no capture.
- Board validation: no square is the end of one jump and the start of another.

## Toggle rules (config, defaults in bold)
| Rule | Options |
|---|---|
| Finish | **Exact roll needed** (roll past 100 = no move, turn passes) / Bounce-back (96 + 6 -> 98) |
| Extra turn on 6 | **On** / Off |
| Extra turn on a 6 that overshoots | **On** / Off |
| Three 6s in a row | **Third 6 void, turn passes** / Back to start |
| Start | **Enter on first roll** / Need a 6 to start |
| 3-4 player game end | **First winner ends the game** / Play on until all but one finish (ranking) |
| Snake heads move every N rounds | **1** (range 1-10) — only on boards with moving snakes |
| Freeze power / Red Jump power | **On** / **On** — only on boards that have powers |

Turn order: highest first roll starts (tie -> re-roll those players), then clockwise.
A winner never gets the extra roll.

## Powers (only Freeze and Red Jump)
Power squares are marked squares fixed per board; they are not part of any snake/ladder and are never
square 1 or 100, nor a jump start/end.
- **Freeze:** the player who lands on it skips their next normal turn. A 6's extra roll in the same turn still happens; the skip applies to the following turn.
- **Red Jump:** random 1-5 steps, forward or backward (50/50), as in Ludo. Backward never goes below square 1.
  A forward result past 100 is cancelled (token stays); landing exactly on 100 wins. The result square triggers
  nothing (no snake/ladder/power) — same "one jump per move" rule.

## Boards (chosen on `snake_page_2`)
| Board | Snakes | Powers |
|---|---|---|
| **Moving Snakes** | Each snake head moves randomly within its own row; the tail stays | Freeze + Red Jump |
| **Classic** | Fixed | None |
| **Snake Pit** | Snake heads are in different rows than Moving Snakes, and there are more snakes; the heads also move within their rows (*my call*) | Freeze + Red Jump |

Head-moving rule (boards with moving snakes): after every N completed rounds (a round = every active player has had a turn),
each head jumps to a random valid square in its own row, excluding: square 1 and 100, any ladder start/end, any power square,
any other snake's head or tail, and its current square (when another option exists). A visible notice precedes the move.
A token already standing on the new head square is unaffected (only landings trigger jumps).

Suggested contents (*my calls*; the builder fixes exact squares, subject to the validator):
- Moving Snakes: 7 snakes, 7 ladders, 3 Freeze, 2 Red Jump.
- Classic: 8 snakes, 8 ladders, no powers.
- Snake Pit: 12 snakes, 6 ladders, 3 Freeze, 3 Red Jump; its set of snake-head rows differs from Moving Snakes'.

## Settings
A third tab "Snakes & Ladders Rules" in the existing Settings window (next to "Settings" and "Custom Rules").
Holds every toggle above plus a "Reset to defaults" action. Saved under `ludo_snake_rules`; invalid saved data falls back to defaults.
The chosen board is saved under `ludo_snake_board`.

## Navigation
`snake_page_1` Play -> `snake_page_2` (Back returns to page 1) -> Start -> game screen (Back asks to confirm leaving the match,
like Ludo). Hardware Back follows the same chain. Screen ids/hashes follow `snake_page_1`: `snake_page_2`, `snake_game`.

## Approaches considered
- **A (chosen): a separate pure engine** (`src/snake/…`), state in / state out, RNG injected, UI renders state. Testable from a table.
- B: extend the Ludo engine/types — rejected: built around tracks, yards and capture.
- C: put the logic in `App.tsx` — rejected: untestable edge cases, bloats an already large file.

## Constraints
- Reuse: `engine/rng.ts` (`createPRNG`), `Dice3D`, `SetupUI` primitives, `TokenPreviewSVG`, the 9-colour palette, sound engine.
- No raw hex colours in new `.ts/.tsx` files. Do not commit unless the user asks. Pass N Play files are not edited
  (the Settings tab is an additive change to `SetupModal.tsx`).

## Decisions made by me (open to correction)
- Snake Pit's snakes also move; heads move every round by default; board names; snake/ladder/power counts above.
- Freeze applies to the following turn; Red Jump cancel/clamp rules above; power squares fixed per board.
- Defaults in the toggle table.

## Left to the builder
Exact square numbers of every board (validated by tests), component decomposition, animations and notices,
game-screen layout (it gets its own brainstorm before Plan 3), mini-board previews on `snake_page_2`.
