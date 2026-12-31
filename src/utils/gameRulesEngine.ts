import { Player, Pawn, GameRules, PlayerColor, GameMode } from '../types/ludo';
import { stepToGlobalIndex, isSafeGlobalCell } from './boardCoordinates';

export interface MoveOutcome {
  pawnId: number;
  fromStep: number;
  toStep: number;
  reachedHome: boolean;
  capturedPawn: {
    playerColor: PlayerColor;
    pawnId: number;
    step: number;
  } | null;
  landedOnSafeCell: boolean;
  bonusRoll: boolean;
  bonusReason: 'ROLL_SIX' | 'CAPTURE' | 'HOME_REACH' | null;
  landedOnFreezeStar?: boolean;
  usedFreezeStarIndex?: number | null;
  usedJumpIconIndex?: number | null;
  jumpSteps?: number;
  jumpToStep?: number;
  /** True when a forward jump carried a circling (home-locked / past-entrance) token INTO its home column */
  jumpEnteredCorridor?: boolean;
  jumpCapturedPawn?: {
    playerColor: PlayerColor;
    pawnId: number;
    step: number;
  } | null;
  /**
   * Pair rule: the mover had 2 tokens on a box that an opponent token was sharing with them. Moving one away
   * leaves a lone token next to the opponent, and that lone token is killed (sent back to the yard).
   * playerColor is the mover's own colour; killerColor is the opponent whose token stays on the box.
   */
  leftBehindCapturedPawn?: {
    playerColor: PlayerColor;
    pawnId: number;
    step: number;
    killerColor: PlayerColor;
  } | null;
}

/** True when a pawn stands on the shared outer track (not in the yard, home column or home). */
function isPawnOnOuterTrack(pawn: Pawn): boolean {
  return pawn.step >= 0 && (pawn.step <= 50 || (pawn.step === 51 && !pawn.inHomeCorridor)) && !pawn.isHome;
}

/**
 * Pair rule: an opponent that has 2 or more of its own tokens on a box forms a pair there. A token landing on
 * that box captures none of them; it simply joins the box and all of them share it.
 */
function countPlayerPawnsOnCell(player: Player, globalIdx: number, excludePawnId?: number): Pawn[] {
  return player.pawns.filter(
    pw => pw.id !== excludePawnId && isPawnOnOuterTrack(pw) && stepToGlobalIndex(player.color, pw.step) === globalIdx
  );
}

/** Dice rolls that open a token from the yard under the given rules. */
export function getUnlockRolls(rules: Pick<GameRules, 'openOnSixOnly' | 'pawnUnlock'>): number[] {
  switch (rules.pawnUnlock) {
    case 'SIX':
      return [6];
    case 'ONE_OR_SIX':
      return [1, 6];
    case 'FIVE':
      return [5];
    case 'ONE':
      return [1];
    default:
      return rules.openOnSixOnly ? [6] : [1, 6];
  }
}

// Helper to create pawns with support for One Token Out rule
export function createPawns(color: PlayerColor, oneTokenOut: boolean = false): Pawn[] {
  return [
    { id: 0, color, step: oneTokenOut ? 0 : -1, isHome: false },
    { id: 1, color, step: -1, isHome: false },
    { id: 2, color, step: -1, isHome: false },
    { id: 3, color, step: -1, isHome: false },
  ];
}

// Check if an individual pawn can legally move with the given roll
export function canPawnMove(
  player: Player,
  pawn: Pawn,
  roll: number,
  rules: GameRules
): boolean {
  if (pawn.isHome || pawn.step >= 56) {
    return false;
  }

  // Rule 1: Frozen pawns cannot move until thawed
  if (pawn.isFrozen || (pawn.frozenTurnsLeft !== undefined && pawn.frozenTurnsLeft > 0)) {
    return false;
  }

  // Case 1: Pawn is in base yard
  if (pawn.step === -1) {
    return getUnlockRolls(rules).includes(roll);
  }

  // Case 2: Pawn is on track or in home corridor
  // Rule: In Quick Mode (mustCaptureToEnterHome = true), token CANNOT enter home corridor without a capture.
  // Instead, it continues circling the main outer track indefinitely (all rolls 1..6 are valid).
  // A pawn already inside its home corridor (entered via a Jump Icon) is no longer subject to the lock.
  const isHomeLocked = Boolean(rules.mustCaptureToEnterHome && !player.hasCaptured && pawn.inHomeCorridor !== true);
  if (isHomeLocked) {
    return true;
  }

  // If token is on the outer track at step 51 (having circled past entrance):
  // It cannot enter the corridor from step 51; it must wrap to step 0 and circle around.
  // So all rolls 1..6 wrap to (51 + roll) % 52 and are legal!
  if (pawn.inHomeCorridor === false && pawn.step === 51) {
    return true;
  }

  const targetStep = pawn.step + roll;

  // Exact roll required to reach home center (step 56)
  if (targetStep > 56) {
    return false;
  }

  return true;
}

/**
 * Turn-ends a token stays frozen after landing on a Freeze Star. The owner's current turn (with any bonus rolls)
 * still has to end, so it counts too: the token then misses the owner's whole next turn. When a finished teammate
 * moved the token, the owner's current turn is not running and only the next one counts.
 */
export function frozenTurnsOnLanding(ownersTurn: boolean): number {
  return ownersTurn ? 2 : 1;
}

/** One turn of the owner has ended: frozen tokens count down and thaw at 0. */
export function thawAfterTurn(pawns: Pawn[]): Pawn[] {
  return pawns.map(pw => {
    if (!pw.isFrozen || pw.frozenTurnsLeft === undefined) return pw;
    const remaining = pw.frozenTurnsLeft - 1;
    return remaining <= 0 ? { ...pw, isFrozen: false, frozenTurnsLeft: 0 } : { ...pw, frozenTurnsLeft: remaining };
  });
}

// Return list of all legal movable pawns for current player
export function getLegalPawns(
  player: Player,
  roll: number,
  rules: GameRules
): Pawn[] {
  return player.pawns.filter(p => canPawnMove(player, p, roll, rules));
}

// Calculate the full outcome of moving a pawn
export function calculateMoveOutcome(
  players: Player[],
  activePlayer: Player,
  pawnId: number,
  roll: number,
  rules: GameRules,
  freezeStarIndices: number[] = [],
  jumpIconIndex: number | null | number[] = null,
  dualJumpIndices?: number[]
): MoveOutcome {
  const pawn = activePlayer.pawns[pawnId];
  const fromStep = pawn.step;
  const isHomeLocked = Boolean(rules.mustCaptureToEnterHome && !activePlayer.hasCaptured && pawn.inHomeCorridor !== true);
  const isPastEntranceOnTrack = Boolean(pawn.inHomeCorridor === false && fromStep === 51);
  const mustCircleTrack = isHomeLocked || isPastEntranceOnTrack;

  const toStep = fromStep === -1 ? 0 : (mustCircleTrack ? (fromStep + roll) % 52 : fromStep + roll);
  const reachedHome = !mustCircleTrack && toStep === 56;

  let capturedPawn: MoveOutcome['capturedPawn'] = null;
  let landedOnSafeCell = false;
  let landedOnFreezeStar = false;
  let usedFreezeStarIndex: number | null = null;
  let usedJumpIconIndex: number | null = null;
  let jumpSteps: number | undefined;
  let jumpToStep: number | undefined;
  let jumpCapturedPawn: MoveOutcome['capturedPawn'] = null;
  let jumpEnteredCorridor = false;

  // Check captures if landing on global track
  const willEnterCorridor = !mustCircleTrack && toStep >= 51 && toStep <= 56;
  const isOnTrack = !reachedHome && toStep >= 0 && (toStep <= 50 || (!willEnterCorridor && toStep === 51));
  if (isOnTrack) {
    const landingGlobalIdx = stepToGlobalIndex(activePlayer.color, toStep)!;
    
    // Freeze Star check: sets landedOnFreezeStar flag and registers consumed index
    const isStandardSafe = isSafeGlobalCell(landingGlobalIdx, rules.safeZoneMode);
    const isFreezeStar = Boolean(freezeStarIndices && freezeStarIndices.includes(landingGlobalIdx));

    if (isFreezeStar) {
      landedOnFreezeStar = true;
      usedFreezeStarIndex = landingGlobalIdx;
      landedOnSafeCell = true;
    } else {
      landedOnSafeCell = isStandardSafe;
    }

    // Check captures:
    // 1. If opponent pawn is FROZEN (isFrozen === true), it is vulnerable and gets captured!
    // 2. If the cell is NOT a safe cell (standard safe or freeze star), any opponent pawn gets captured.
    for (const opponent of players) {
      if (opponent.color === activePlayer.color || opponent.rank !== null) continue;

      // In TEAM_UP mode, check Friendly Kill rule
      const isTeammate = Boolean(
        activePlayer.team &&
        opponent.team &&
        activePlayer.team === opponent.team
      );

      // If teammates and friendlyKill is explicitly false, cannot capture teammate
      if (isTeammate && rules.friendlyKill === false) {
        continue;
      }

      // Pair rule: 2+ tokens of this opponent on the box cannot be captured; the mover just joins them.
      if (countPlayerPawnsOnCell(opponent, landingGlobalIdx).length >= 2) continue;

      for (const oppPawn of opponent.pawns) {
        const oppOnTrack = isPawnOnOuterTrack(oppPawn);
        if (oppOnTrack) {
          const oppGlobalIdx = stepToGlobalIndex(opponent.color, oppPawn.step);
          if (oppGlobalIdx === landingGlobalIdx) {
            // Opponent pawn is captured if:
            // - The pawn is FROZEN (isFrozen === true), OR
            // - The tile is NOT a safe zone
            const isProtected = isStandardSafe || (isFreezeStar && !oppPawn.isFrozen);
            if (!isProtected || oppPawn.isFrozen) {
              capturedPawn = {
                playerColor: opponent.color,
                pawnId: oppPawn.id,
                step: oppPawn.step,
              };
              landedOnSafeCell = false;
              break;
            }
          }
        }
      }
      if (capturedPawn) break;
    }

    // Rule 2: Jump Icon check (triggers random 1-5 step jump forward, or backward for dual-power icons)
    const isJumpLanding = Array.isArray(jumpIconIndex)
      ? jumpIconIndex.includes(landingGlobalIdx)
      : (jumpIconIndex !== null && jumpIconIndex !== undefined && landingGlobalIdx === jumpIconIndex);

    if (isJumpLanding) {
      usedJumpIconIndex = landingGlobalIdx;
      // Red (dual) jump icons carry the backward power along with forward; Yellow ones are forward only.
      // Without an explicit dual list (older saves / callers) the first 2 icons are the dual ones.
      const isDualDirection = Array.isArray(dualJumpIndices)
        ? dualJumpIndices.includes(landingGlobalIdx)
        : Array.isArray(jumpIconIndex)
        ? (jumpIconIndex.indexOf(landingGlobalIdx) >= 0 && jumpIconIndex.indexOf(landingGlobalIdx) < 2)
        : false;

      const k = Math.floor(Math.random() * 5) + 1; // 1..5
      const isBackward = isDualDirection && (Math.random() < 0.5);
      jumpSteps = isBackward ? -k : k;
      let targetJump: number;
      if (mustCircleTrack && jumpSteps > 0 && toStep + jumpSteps >= 51) {
        // Jump Icon next to the home column: a forward jump that is big enough to cross the entrance
        // carries the token INTO its home column instead of sending it around the track for another lap.
        targetJump = Math.min(56, toStep + jumpSteps);
        jumpEnteredCorridor = true;
      } else if (mustCircleTrack) {
        targetJump = (toStep + jumpSteps + 52) % 52;
      } else {
        targetJump = toStep + jumpSteps;
        if (targetJump < 0) targetJump = 0;
        if (targetJump > 56) targetJump = 56;
      }
      jumpToStep = targetJump;

      // Check secondary landing effects after jump
      const isJumpEnteringCorridor = (!mustCircleTrack || jumpEnteredCorridor) && jumpToStep >= 51 && jumpToStep <= 56;
      const isJumpOnTrack = jumpToStep >= 0 && (jumpToStep <= 50 || (!isJumpEnteringCorridor && jumpToStep === 51));
      if (isJumpOnTrack) {
        const jumpLandingGlobalIdx = stepToGlobalIndex(activePlayer.color, jumpToStep)!;
        const jumpOnFreeze = Boolean(freezeStarIndices && freezeStarIndices.includes(jumpLandingGlobalIdx));
        const jumpStandardSafe = isSafeGlobalCell(jumpLandingGlobalIdx, rules.safeZoneMode);

        if (jumpOnFreeze) {
          landedOnFreezeStar = true;
          usedFreezeStarIndex = jumpLandingGlobalIdx;
        }

        for (const opponent of players) {
          if (opponent.color === activePlayer.color || opponent.rank !== null) continue;
          const isTeammate = Boolean(activePlayer.team && opponent.team && activePlayer.team === opponent.team);
          if (isTeammate && rules.friendlyKill === false) continue;
          if (countPlayerPawnsOnCell(opponent, jumpLandingGlobalIdx).length >= 2) continue;

          for (const oppPawn of opponent.pawns) {
            const oppOnTrack = isPawnOnOuterTrack(oppPawn);
            if (oppOnTrack) {
              const oppGlobalIdx = stepToGlobalIndex(opponent.color, oppPawn.step);
              if (oppGlobalIdx === jumpLandingGlobalIdx) {
                if (!jumpStandardSafe || oppPawn.isFrozen) {
                  jumpCapturedPawn = {
                    playerColor: opponent.color,
                    pawnId: oppPawn.id,
                    step: oppPawn.step,
                  };
                  break;
                }
              }
            }
          }
          if (jumpCapturedPawn) break;
        }
      }
    }
  }

  // Pair rule, second half: moving one token off a shared box leaves the other one alone with the opponent,
  // and that lone token is killed. Only on boxes that are not safe cells.
  let leftBehindCapturedPawn: MoveOutcome['leftBehindCapturedPawn'] = null;
  if (isPawnOnOuterTrack(pawn)) {
    const fromGlobalIdx = stepToGlobalIndex(activePlayer.color, fromStep);
    if (fromGlobalIdx !== null && fromGlobalIdx !== undefined && !isSafeGlobalCell(fromGlobalIdx, rules.safeZoneMode)) {
      const stayingBehind = countPlayerPawnsOnCell(activePlayer, fromGlobalIdx, pawnId);
      if (stayingBehind.length === 1) {
        const lone = stayingBehind[0];
        const killer = players.find(opponent => {
          if (opponent.color === activePlayer.color || opponent.rank !== null || opponent.isActive === false) return false;
          const isTeammate = Boolean(activePlayer.team && opponent.team && activePlayer.team === opponent.team);
          if (isTeammate && rules.friendlyKill === false) return false;
          return countPlayerPawnsOnCell(opponent, fromGlobalIdx).length > 0;
        });
        if (killer) {
          leftBehindCapturedPawn = {
            playerColor: activePlayer.color,
            pawnId: lone.id,
            step: lone.step,
            killerColor: killer.color,
          };
        }
      }
    }
  }

  // Determine bonus roll rewards
  let bonusRoll = false;
  let bonusReason: MoveOutcome['bonusReason'] = null;

  const totalCaptured = capturedPawn || jumpCapturedPawn;
  const isFinalHome = reachedHome || jumpToStep === 56;

  if (totalCaptured && rules.bonusOnCapture) {
    bonusRoll = true;
    bonusReason = 'CAPTURE';
  } else if (isFinalHome && rules.bonusOnHomeReach) {
    bonusRoll = true;
    bonusReason = 'HOME_REACH';
  } else if (roll === 6) {
    bonusRoll = true;
    bonusReason = 'ROLL_SIX';
  }

  return {
    pawnId,
    fromStep,
    toStep,
    reachedHome,
    capturedPawn,
    landedOnSafeCell,
    bonusRoll,
    bonusReason,
    landedOnFreezeStar,
    usedFreezeStarIndex,
    usedJumpIconIndex,
    jumpSteps,
    jumpToStep,
    jumpCapturedPawn,
    jumpEnteredCorridor,
    leftBehindCapturedPawn,
  };
}

// Check if a player has completed all their required tokens into home or assigned rank
export function isPlayerFinished(player: Player, mode?: GameMode): boolean {
  if (player.rank !== null) return true;
  if (!player.pawns || player.pawns.length === 0) return false;
  const tokensNeeded = mode === 'QUICK_MODE' ? 1 : 4;
  const finishedCount = player.pawns.filter(p => p.isHome || p.step >= 56).length;
  return finishedCount >= tokensNeeded;
}

// Get next eligible active player clockwise
// In Classic and other non-team modes: strictly skip any finished player!
// In TEAM_UP mode: players continue rolling dice to assist their partner until the team wins
export function getNextPlayerIndex(players: Player[], currentIndex: number, gameMode?: GameMode): number {
  const total = players.length;
  for (let i = 1; i <= total; i++) {
    const nextIdx = (currentIndex + i) % total;
    const candidate = players[nextIdx];
    if (!candidate || !candidate.isActive) continue;

    if (gameMode === 'TEAM_UP') {
      if (candidate.rank === null) {
        return nextIdx;
      }
    } else {
      if (!isPlayerFinished(candidate, gameMode)) {
        return nextIdx;
      }
    }
  }
  return currentIndex;
}

// Check how many players remain active and unfinished
export function countActiveRemainingPlayers(players: Player[], mode?: GameMode): number {
  return players.filter(p => p.isActive && !isPlayerFinished(p, mode)).length;
}

// Check winner for TEAM_UP (2v2) mode
export function checkTeamUpWinner(players: Player[]): 'TEAM_A' | 'TEAM_B' | null {
  // Players who left the match (isActive === false) no longer count towards their team
  const teamAPlayers = players.filter(p => p.team === 'TEAM_A' && p.isActive !== false);
  const teamBPlayers = players.filter(p => p.team === 'TEAM_B' && p.isActive !== false);

  if (teamAPlayers.length > 0 && teamAPlayers.every(p => p.pawns.every(pawn => pawn.isHome))) {
    return 'TEAM_A';
  }
  if (teamBPlayers.length > 0 && teamBPlayers.every(p => p.pawns.every(pawn => pawn.isHome))) {
    return 'TEAM_B';
  }
  return null;
}


// ============================================================================
// EXIT PLAYER (mid-match removal of a single player, all Pass & Play modes)
// ============================================================================

/** Players that can still be removed from the match: seated, and not already finished/ranked. */
export function getExitablePlayers(players: Player[], mode?: GameMode): Player[] {
  return players.filter(p => {
    if (!p.isActive) return false;
    if (mode === 'TEAM_UP') return p.rank === null;
    return !isPlayerFinished(p, mode);
  });
}

export interface ExitPlayerResult {
  players: Player[];
  /** Index of the player whose turn it is after the removal */
  activePlayerIndex: number;
  /** True when the removed player was the one holding the turn */
  removedWasActive: boolean;
  /** True when the removal ends the match */
  matchOver: boolean;
  /** TEAM_UP only: winning team once the match is over (0 = Team A, 1 = Team B) */
  winningTeam: number | null;
}

/**
 * Remove one player from a running match. Their tokens are sent off the board (reset to the yard
 * of a now-inactive seat, which the board and HUD no longer render) and turn order skips them.
 * Returns null when the player cannot be removed (unknown, already out or already finished).
 */
export function removePlayerFromMatch(
  players: Player[],
  playerId: string,
  activePlayerIndex: number,
  mode?: GameMode
): ExitPlayerResult | null {
  const targetIdx = players.findIndex(p => p.id === playerId);
  if (targetIdx < 0) return null;
  if (!getExitablePlayers(players, mode).some(p => p.id === playerId)) return null;

  let updated: Player[] = players.map((p, i) =>
    i === targetIdx
      ? {
          ...p,
          isActive: false,
          consecutiveSixes: 0,
          pawns: p.pawns.map(pw => ({
            id: pw.id,
            color: pw.color,
            step: -1,
            isHome: false,
          })),
        }
      : p
  );

  const removedWasActive = targetIdx === activePlayerIndex;
  let matchOver = false;
  let winningTeam: number | null = null;

  if (mode === 'TEAM_UP') {
    const activeA = updated.filter(p => p.isActive && p.team === 'TEAM_A').length;
    const activeB = updated.filter(p => p.isActive && p.team === 'TEAM_B').length;
    let winner: 'TEAM_A' | 'TEAM_B' | null = null;
    if (activeA === 0 && activeB > 0) winner = 'TEAM_B';
    else if (activeB === 0 && activeA > 0) winner = 'TEAM_A';
    else winner = checkTeamUpWinner(updated);

    if (winner) {
      matchOver = true;
      winningTeam = winner === 'TEAM_A' ? 0 : 1;
      updated = updated.map(p => (p.isActive ? { ...p, rank: p.team === winner ? 1 : 2 } : p));
    }
  } else if (countActiveRemainingPlayers(updated, mode) <= 1) {
    matchOver = true;
    const totalActive = updated.filter(p => p.isActive).length;
    updated = updated.map(p =>
      p.isActive && p.rank === null ? { ...p, rank: totalActive } : p
    );
  }

  const nextIndex =
    removedWasActive && !matchOver
      ? getNextPlayerIndex(updated, activePlayerIndex, mode)
      : activePlayerIndex;

  return {
    players: updated,
    activePlayerIndex: nextIndex,
    removedWasActive,
    matchOver,
    winningTeam,
  };
}
