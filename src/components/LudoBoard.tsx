import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, Pawn, PlayerColor, Coordinate, TurnPhase, BoardTheme, TokenId, GameRules } from '../types/ludo';
import { 
  getPawnCoordinate, 
  GLOBAL_TRACK,
  BASE_SOCKETS,
} from '../utils/boardCoordinates';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Zap, Crown, Lock, Unlock } from 'lucide-react';
import { TokenPreviewSVG, getCanonicalFamily, getTokenBoardLiftPx } from './TokenPreviewSVG';
import { FrozenIce } from './FrozenIce';
import { SmoothToken } from './SmoothToken';
import { MotionKind, MotionPoint, getUnlockMs } from '../utils/tokenMotion';

interface LudoBoardProps {
  players: Player[];
  activePlayer: Player;
  phase: TurnPhase;
  legalPawnIds: number[];
  friendlyKillPawnIds?: number[];
  animatingPawn: {
    color: PlayerColor;
    pawnId: number;
    coord: Coordinate;
    isHopping: boolean;
    isRewinding?: boolean;
    /** leaving the yard: slow high arc with a pop (see tokenMotion 'unlock') */
    isUnlocking?: boolean;
    /** duration of this one move; defaults to the pawn speed */
    durationMs?: number;
    /** capture rewind: every cell back to the yard socket, played as one continuous glide */
    rewindPath?: Coordinate[];
  } | null;
  onPawnClick: (pawnId: number) => void;
  /** The flying token's current move has really finished on screen. */
  onPawnArrive?: () => void;
  theme?: BoardTheme;
  freezeStarIndices?: number[];
  jumpIconIndex?: number | null;
  jumpIconIndices?: number[];
  /** Red (forward/backward) jump icons; the other jump icons are Yellow (forward only) */
  dualJumpIndices?: number[];
  movablePlayerId?: string;
  selectedTokenId?: TokenId;
  pawnSpeedMs?: number;
  rules?: GameRules;
  unlockedPlayerColor?: PlayerColor | null;
}

/** Cells of the shared outer track ("common columns"), as "row-col" keys. */
const COMMON_TRACK_KEYS = new Set(GLOBAL_TRACK.map(c => `${c.row}-${c.col}`));
/** Offsets (px) of the tiny sparkle dots around the landing point. */
const SPARKLE_DOTS: [number, number][] = [[-7, -2], [7, -3], [-3, 5], [4, 5], [0, -6]];

export const LudoBoard: React.FC<LudoBoardProps> = ({
  players,
  activePlayer,
  phase,
  legalPawnIds,
  friendlyKillPawnIds = [],
  animatingPawn,
  onPawnClick,
  onPawnArrive,
  freezeStarIndices = [],
  jumpIconIndex = null,
  jumpIconIndices = [],
  dualJumpIndices,
  movablePlayerId,
  selectedTokenId,
  pawnSpeedMs = 250,
  rules,
  unlockedPlayerColor = null,
}) => {
  // Quadrant visual configurations dynamically derived from player choices.
  // In 2-player (or 3-player) matches, if active players pick colors like Green or Blue,
  // the remaining empty quadrants are automatically assigned distinct canonical colors
  // so no empty quadrant duplicates an active player's color on the board!
  const quadrantConfigs = useMemo<Record<PlayerColor, {
    seatColor: string;
    baseColor: string;
    textColor: string;
    textSize: string;
    name: string;
    isActive: boolean;
    player?: Player;
  }>>(() => {
    const ALL_CANONICAL: PlayerColor[] = ['RED', 'GREEN', 'YELLOW', 'BLUE'];

    const defaultSeatMap: Record<PlayerColor, {
      seatColor: string;
      baseColor: string;
      textColor: string;
      textSize: string;
    }> = {
      RED: {
        seatColor: 'var(--seat-red)',
        baseColor: 'var(--seat-red)',
        textColor: 'var(--text-light)',
        textSize: 'text-[16px]',
      },
      GREEN: {
        seatColor: 'var(--seat-green)',
        baseColor: 'var(--seat-green)',
        textColor: 'var(--text-light)',
        textSize: 'text-[19px]',
      },
      YELLOW: {
        seatColor: 'var(--accent-yellow)',
        baseColor: 'var(--accent-yellow)',
        textColor: 'var(--text-dark)',
        textSize: 'text-[16px]',
      },
      BLUE: {
        seatColor: 'var(--seat-blue)',
        baseColor: 'var(--seat-blue)',
        textColor: 'var(--text-light)',
        textSize: 'text-[16px]',
      },
    };

    // 1. Identify canonical families taken by active players
    const activePlayers = players.filter(p => p.isActive);
    const takenFamilies = new Set<PlayerColor>();
    activePlayers.forEach(p => {
      const fam = getCanonicalFamily(p.tokenColorHex || p.color);
      if (fam) takenFamilies.add(fam);
    });

    // 2. Available canonical colors not used by any active player
    const availableColors = ALL_CANONICAL.filter(c => !takenFamilies.has(c));

    // 3. Smart resolution for empty quadrants so empty seats never duplicate active player colors
    const emptySeats = ALL_CANONICAL.filter(c => !players.some(p => p.color === c && p.isActive));
    const emptySeatAssignments = new Map<PlayerColor, PlayerColor>();

    // Pass 1: Empty seats that can keep their native default color without clashing
    emptySeats.forEach(seat => {
      const availIdx = availableColors.indexOf(seat);
      if (availIdx !== -1) {
        emptySeatAssignments.set(seat, seat);
        availableColors.splice(availIdx, 1);
      }
    });

    // Pass 2: Remaining empty seats take next available distinct color
    emptySeats.forEach(seat => {
      if (!emptySeatAssignments.has(seat) && availableColors.length > 0) {
        const fallback = availableColors.shift()!;
        emptySeatAssignments.set(seat, fallback);
      }
    });

    // 4. Build config for each quadrant
    const result = {} as Record<PlayerColor, {
      seatColor: string;
      baseColor: string;
      textColor: string;
      textSize: string;
      name: string;
      isActive: boolean;
      player?: Player;
    }>;

    ALL_CANONICAL.forEach(quadrantColor => {
      const player = players.find(p => p.color === quadrantColor && p.isActive);
      const defaultCfg = defaultSeatMap[quadrantColor];

      if (player) {
        const chosenColor = player.tokenColorHex || defaultCfg.seatColor;
        const seatColor = chosenColor;
        const baseColor = chosenColor;

        // Dynamically compute high-contrast text color without any raw hex codes in source
        let textColor = defaultCfg.textColor;
        if (chosenColor.startsWith('#')) {
          const hex = chosenColor.replace(/[^0-9a-fA-F]/g, '');
          if (hex.length === 6 || hex.length === 8) {
            const r = parseInt(hex.slice(0, 2), 16);
            const g = parseInt(hex.slice(2, 4), 16);
            const b = parseInt(hex.slice(4, 6), 16);
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            textColor = lum > 0.55 ? 'var(--text-dark)' : 'var(--text-light)';
          }
        } else if (
          chosenColor.includes('yellow') ||
          chosenColor.includes('gold') ||
          chosenColor.includes('silver') ||
          chosenColor.includes('tint')
        ) {
          textColor = 'var(--text-dark)';
        } else {
          textColor = 'var(--text-light)';
        }

        result[quadrantColor] = {
          ...defaultCfg,
          seatColor,
          baseColor,
          textColor,
          name: player.name,
          isActive: true,
          player,
        };
      } else {
        // Empty quadrant: use its assigned distinct canonical color
        const assignedCanonical = emptySeatAssignments.get(quadrantColor) || quadrantColor;
        const fallbackCfg = defaultSeatMap[assignedCanonical];

        result[quadrantColor] = {
          ...fallbackCfg,
          textSize: defaultCfg.textSize,
          name: '',
          isActive: false,
          player: undefined,
        };
      }
    });

    return result;
  }, [players]);

  const getQuadrantConfig = (color: PlayerColor) => quadrantConfigs[color];

  // The yard sockets are laid out by CSS, not on the 15x15 grid, so a token flying to or from its yard uses the
  // measured place of its socket. Aiming at the grid estimate made it stop beside the socket and then jump into it.
  const tokenLayer = useRef<HTMLDivElement>(null);
  const sockets = useRef<Record<string, HTMLDivElement | null>>({});
  const toPoint = (color: PlayerColor, pawnId: number, coord: Coordinate): MotionPoint => {
    const grid = { x: ((coord.col + 0.5) / 15) * 100, y: ((coord.row + 0.5) / 15) * 100 };
    const socket = sockets.current[`${color}-${pawnId}`];
    if (coord !== BASE_SOCKETS[color][pawnId] || !socket || !tokenLayer.current) return grid;
    const layer = tokenLayer.current.getBoundingClientRect();
    const box = socket.getBoundingClientRect();
    if (!layer.width || !layer.height) return grid;
    // the flying token hangs a little differently from its point than the resting one does from its socket
    const hang = window.matchMedia('(min-width: 640px)').matches ? 0.38 : 1.36;
    return {
      x: ((box.left + box.width / 2 - layer.left) / layer.width) * 100,
      y: ((box.top + box.height / 2 + hang - layer.top) / layer.height) * 100,
    };
  };

  // Faint sparkle under the token each time it lands on a cell of the common track (not yard, home column or rewind).
  const [sparkles, setSparkles] = useState<{ id: number; row: number; col: number; delayMs: number }[]>([]);
  const sparkleId = useRef(0);
  const sparkleTimers = useRef<number[]>([]);
  useEffect(() => {
    if (!animatingPawn || animatingPawn.isRewinding || !animatingPawn.isHopping) return;
    const { row, col } = animatingPawn.coord;
    if (!COMMON_TRACK_KEYS.has(`${row}-${col}`)) return;
    const ms = animatingPawn.durationMs ?? pawnSpeedMs;
    // appear as the token touches down: travel ends at ~86 % of a hop, ~80 % of an unlock jump
    const delayMs = Math.round(ms * (animatingPawn.isUnlocking ? 0.8 : 0.82));
    const id = ++sparkleId.current;
    setSparkles(prev => [...prev.slice(-5), { id, row, col, delayMs }]);
    const timer = window.setTimeout(() => setSparkles(prev => prev.filter(sp => sp.id !== id)), delayMs + 650);
    sparkleTimers.current.push(timer);
  }, [animatingPawn?.coord.row, animatingPawn?.coord.col, animatingPawn?.isHopping]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sparkleTimers.current.forEach(t => clearTimeout(t)), []);

  // Thaw: a token whose freeze ended on its own (still on the board, not killed) plays a short melt for ~450 ms.
  const [thawing, setThawing] = useState<Set<string>>(() => new Set());
  const prevFrozen = useRef<Set<string>>(new Set());
  const thawTimers = useRef<number[]>([]);
  useEffect(() => {
    const nowFrozen = new Set<string>();
    const thawed: string[] = [];
    players.forEach(p => p.pawns.forEach(pw => {
      const key = `${p.color}-${pw.id}`;
      if (pw.isFrozen) nowFrozen.add(key);
      else if (prevFrozen.current.has(key) && pw.step >= 0 && !pw.isHome) thawed.push(key);
    }));
    prevFrozen.current = nowFrozen;
    if (thawed.length === 0) return;
    setThawing(prev => new Set([...prev, ...thawed]));
    const timer = window.setTimeout(() => {
      setThawing(prev => {
        const next = new Set(prev);
        thawed.forEach(k => next.delete(k));
        return next;
      });
    }, 460);
    thawTimers.current.push(timer);
  }, [players]);
  useEffect(() => () => thawTimers.current.forEach(t => clearTimeout(t)), []);

  const redConfig = quadrantConfigs['RED'];
  const greenConfig = quadrantConfigs['GREEN'];
  const yellowConfig = quadrantConfigs['YELLOW'];
  const blueConfig = quadrantConfigs['BLUE'];

  // Helper to render Yard Base socket (with perfectly positioned stationary token when in base)
  const renderYardSocket = (
    color: PlayerColor,
    config: ReturnType<typeof getQuadrantConfig>,
    idx: number
  ) => {
    const pawn = config.player?.pawns.find(pw => pw.id === idx);
    const isInBase = pawn && pawn.step === -1;
    const isPawnAnimating =
      animatingPawn && animatingPawn.color === color && animatingPawn.pawnId === idx;
    const showToken = isInBase && !isPawnAnimating && config.isActive;

    const isLegal =
      showToken &&
      config.player?.id === (movablePlayerId ?? activePlayer.id) &&
      phase === 'SELECTING_PAWN' &&
      legalPawnIds.includes(idx);

    return (
      <div
        key={idx}
        ref={node => {
          sockets.current[`${color}-${idx}`] = node;
        }}
        onClick={e => {
          if (isLegal) {
            e.stopPropagation();
            onPawnClick(idx);
          }
        }}
        className={`w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] rounded-full shadow-inner flex items-center justify-center border-[1.5px] relative transition-transform ${
          isLegal ? 'cursor-pointer hover:scale-110 active:scale-95' : ''
        }`}
        style={{
          backgroundColor: config.seatColor,
          borderColor: 'var(--grid-line)',
        }}
      >
        {showToken && (
          <div
            className={`relative flex items-center justify-center -translate-y-[2px] sm:-translate-y-[2.5px] ${
              isLegal ? 'pawn-movable' : ''
            }`}
            style={{ top: -getTokenBoardLiftPx(config.player?.tokenId || selectedTokenId, 'yard') }}
          >
            <TokenPreviewSVG
              tokenType={config.player?.tokenId || selectedTokenId || 'pin'}
              color={color}
              customHex={config.player?.tokenColorHex || config.seatColor}
              className="w-[35px] h-[40px] sm:w-[29px] sm:h-[34px]"
              spinRing={Boolean(isLegal)}
            />
          </div>
        )}
      </div>
    );
  };

  // Helper to render Yard Base: 4 stationary sockets OR finished Rank display (e.g. 👑 1, 👑 2, 👑 3)
  const renderYardBase = (
    color: PlayerColor,
    config: ReturnType<typeof getQuadrantConfig>
  ) => {
    const player = config.player;
    const rank = player?.rank;
    const totalActive = players.filter(p => p.isActive).length;
    // In classic Ludo, a player finishes when all their pawns are home (or in quick mode 1 pawn)
    // Only players who actually completed the race one by one display their rank crown watermark.
    // The last unfinished player (loser) retains their yard sockets and tokens, matching Ludo King snap.
    const allPawnsHome = Boolean(player && player.pawns.every(pw => pw.isHome || pw.step >= 56));
    const isWinnerFinished = typeof rank === 'number' && rank > 0 && (
      (totalActive <= 2 ? rank === 1 : rank < totalActive) || allPawnsHome
    );

    return (
      <div
        className="w-[84%] aspect-square rounded-xl p-1.5 sm:p-2 relative flex items-center justify-center shadow-inner overflow-hidden transition-all duration-500"
        style={{
          backgroundColor: 'var(--base-inner)',
          border: '2px solid var(--grid-line)',
        }}
      >
        {isWinnerFinished ? (
          <div className="w-full h-full flex flex-col items-center justify-center animate-in zoom-in-75 duration-500 relative select-none">
            {/* Subtle radial golden glow backdrop */}
            <div
              className="absolute inset-0 rounded-lg opacity-25 pointer-events-none"
              style={{
                background: 'radial-gradient(circle, var(--accent-gold) 0%, transparent 75%)',
              }}
            />
            {/* Majestic Crown Watermark in background */}
            <Crown
              className="absolute w-14 h-14 sm:w-16 sm:h-16 opacity-30 pointer-events-none drop-shadow"
              style={{
                color: 'var(--accent-gold)',
                fill: 'var(--accent-gold)',
              }}
            />
            {/* Golden Crown sitting proudly above rank number */}
            <Crown
              className="w-7 h-7 sm:w-8 sm:h-8 relative z-10 drop-shadow animate-pulse"
              style={{
                color: 'var(--accent-gold)',
                fill: 'var(--accent-gold)',
              }}
            />
            {/* Big Bold Rank Number matching Ludo King reference snap */}
            <span
              className="text-4xl sm:text-5xl font-black leading-none tracking-tight relative z-10 drop-shadow select-none"
              style={{ color: 'var(--text-dark)' }}
            >
              {rank}
            </span>
          </div>
        ) : (
          <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2 place-items-center">
            {[0, 1, 2, 3].map(idx => renderYardSocket(color, config, idx))}
          </div>
        )}
      </div>
    );
  };

  // Collect all static pawns ON THE BOARD (excluding in-base pawns and in-flight hopping pawn)
  interface BoardPawnItem {
    player: Player;
    pawn: Pawn;
    coord: Coordinate;
    isLegal: boolean;
    isFriendlyKill: boolean;
    colorHex: string;
  }

  const boardPawns: BoardPawnItem[] = [];

  players.forEach(p => {
    if (!p.isActive) return;
    const seatColor = getQuadrantConfig(p.color).seatColor;

    p.pawns.forEach(pawn => {
      // Stationary pawns in Yard Base (step === -1) are rendered directly inside their yard base sockets
      if (pawn.step === -1) return;

      if (
        animatingPawn &&
        animatingPawn.color === p.color &&
        animatingPawn.pawnId === pawn.id
      ) {
        return;
      }

      const coord = getPawnCoordinate(p.color, pawn.step, pawn.id, pawn.inHomeCorridor);
      const isLegal =
        p.id === (movablePlayerId ?? activePlayer.id) &&
        phase === 'SELECTING_PAWN' &&
        legalPawnIds.includes(pawn.id);
      const isFriendlyKill = isLegal && friendlyKillPawnIds.includes(pawn.id);

      boardPawns.push({
        player: p,
        pawn,
        coord,
        isLegal,
        isFriendlyKill,
        colorHex: seatColor,
      });
    });
  });

  // Group pawns by cell coordinate to calculate radial stacking offset
  const pawnsByCell: Record<string, BoardPawnItem[]> = {};
  boardPawns.forEach(item => {
    const key = `${Math.round(item.coord.row * 2) / 2},${Math.round(item.coord.col * 2) / 2}`;
    if (!pawnsByCell[key]) pawnsByCell[key] = [];
    pawnsByCell[key].push(item);
  });

  // Home Column Lock state for Quick Mode (mustCaptureToEnterHome)
  const isRedLocked = Boolean(
    rules?.mustCaptureToEnterHome &&
    redConfig.isActive &&
    !players.find(p => p.color === 'RED')?.hasCaptured &&
    players.find(p => p.color === 'RED')?.rank === null
  );
  const isGreenLocked = Boolean(
    rules?.mustCaptureToEnterHome &&
    greenConfig.isActive &&
    !players.find(p => p.color === 'GREEN')?.hasCaptured &&
    players.find(p => p.color === 'GREEN')?.rank === null
  );
  const isYellowLocked = Boolean(
    rules?.mustCaptureToEnterHome &&
    yellowConfig.isActive &&
    !players.find(p => p.color === 'YELLOW')?.hasCaptured &&
    players.find(p => p.color === 'YELLOW')?.rank === null
  );
  const isBlueLocked = Boolean(
    rules?.mustCaptureToEnterHome &&
    blueConfig.isActive &&
    !players.find(p => p.color === 'BLUE')?.hasCaptured &&
    players.find(p => p.color === 'BLUE')?.rank === null
  );

  // Stack rendering (Part 11): 2 tokens at scale 0.85 diagonal, 3-4 at scale 0.65 in 2x2 grid (fits inside cell)
  const getClusterOffset = (index: number, total: number) => {
    if (total <= 1) return { x: 0, y: 0, scale: 1 };
    if (total === 2) {
      const offsets = [
        { x: -4, y: -2, scale: 0.85 },
        { x: 4, y: 2, scale: 0.85 },
      ];
      return offsets[index] || { x: 0, y: 0, scale: 0.85 };
    }
    if (total === 3) {
      // Pair + opponent sharing one box: a small triangle so all three stay inside the box together
      const offsets = [
        { x: -5, y: 4, scale: 0.7 },
        { x: 5, y: 4, scale: 0.7 },
        { x: 0, y: -5, scale: 0.7 },
      ];
      return offsets[index] || { x: 0, y: 0, scale: 0.7 };
    }
    const gridOffsets = [
      { x: -5, y: -5, scale: 0.65 },
      { x: 5, y: -5, scale: 0.65 },
      { x: -5, y: 5, scale: 0.65 },
      { x: 5, y: 5, scale: 0.65 },
    ];
    return gridOffsets[index % 4];
  };

  // Helper to render the golden shield on safe cells (tokens standing here cannot be captured)
  const renderSafeStar = () => (
    <img
      src="/safe_shield.png"
      alt=""
      title="Safe tile"
      draggable={false}
      className="w-4 h-4 sm:w-5 sm:h-5 object-contain select-none pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]"
    />
  );

  // Helper to render Freeze Star on board (Rule 1: ice crystal icon with a gentle frost pulse)
  const renderFreezeStar = () => (
    <div className="relative flex items-center justify-center animate-pulse z-10" title="Freeze Star">
      <img
        src="/freeze_crystal.png"
        alt=""
        draggable={false}
        className="w-5 h-5 sm:w-6 sm:h-6 object-contain select-none pointer-events-none drop-shadow-[0_0_3px_rgba(120,210,255,0.9)]"
      />
    </div>
  );

  // Helper to render Jump Icon on board (Rule 2: Energetic zap / spring jump icon with dual forward/backward support)
  const renderJumpIcon = (trackIdx?: number) => {
    const isDual = trackIdx === undefined
      ? false
      : Array.isArray(dualJumpIndices)
      ? dualJumpIndices.includes(trackIdx)
      : Array.isArray(jumpIconIndices) && jumpIconIndices.indexOf(trackIdx) < 2;
    return (
      <div
        className="relative flex items-center justify-center animate-bounce z-10"
        title={isDual ? "Dual Jump Icon (Forward or Backward 1-5)" : "Jump Icon (+1 to +5)"}
      >
        <Zap
          className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[1.8]"
          style={{
            color: 'var(--grid-line)',
            fill: isDual ? 'var(--ui-modal-loser)' : 'var(--accent-yellow)',
          }}
        />
        {isDual && (
          <span className="absolute -bottom-1 -right-1 text-[7px] font-black text-amber-200 pointer-events-none">⇄</span>
        )}
      </div>
    );
  };

  return (
    <div className="relative aspect-square w-full max-w-[500px] mx-auto select-none touch-manipulation p-1 sm:p-1.5 rounded-2xl bg-slate-900/60 shadow-2xl">
      {/* 15x15 Ludo Board Grid with 3px --board-border and Silver --track-cell background */}
      <div
        className="relative w-full h-full rounded-xl overflow-hidden shadow-inner grid grid-cols-15 grid-rows-15"
        style={{
          backgroundColor: 'var(--track-cell)',
          border: '3px solid var(--board-border)',
        }}
      >

        {/* ===================== 1. RED YARD (Top-Left 6x6) ===================== */}
        <div
          className="col-span-6 row-span-6 flex flex-col items-center justify-between p-1.5 sm:p-2 border-b-2 border-r-2 transition-colors duration-300"
          style={{
            backgroundColor: redConfig.baseColor,
            borderColor: 'var(--grid-line)',
          }}
        >
          {/* Player Name at top of yard */}
          <div
            className={`w-full text-center font-black ${redConfig.textSize} tracking-wide capitalize drop-shadow truncate px-1 leading-tight`}
            style={{ color: redConfig.textColor }}
          >
            {redConfig.isActive ? redConfig.name : ''}
          </div>

          {/* White square base with 4 colored sockets or Rank Badge */}
          {renderYardBase('RED', redConfig)}
          <div className="h-0.5" />
        </div>

        {/* ===================== 2. TOP ARM (Rows 0-5, Cols 6-8) ===================== */}
        <div
          className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2"
          style={{ borderColor: 'var(--grid-line)' }}
        >
          {Array.from({ length: 18 }).map((_, i) => {
            const row = Math.floor(i / 3);
            const colInArm = i % 3;

            // Green Home Corridor (center column: colInArm 1, rows 1..5)
            const isGreenCorridor = colInArm === 1 && row > 0;
            // Green Start Cell: row 1, col 2 in arm (col 8)
            const isGreenStart = row === 1 && colInArm === 2;
            // Safe Star Cell: row 2, col 0 in arm (col 6)
            const isStar = row === 2 && colInArm === 0;
            // Directional arrow at top of corridor (row 0, col 1 in arm)
            const isArrowTop = row === 0 && colInArm === 1;

            const trackIdx = GLOBAL_TRACK.findIndex(c => c.row === row && c.col === (6 + colInArm));
            const isFreezeStar = freezeStarIndices.includes(trackIdx);
            const isJumpIcon = (jumpIconIndices && jumpIconIndices.length > 0) ? jumpIconIndices.includes(trackIdx) : jumpIconIndex === trackIdx;

            return (
              <div
                key={`top-${i}`}
                className="border flex items-center justify-center relative"
                style={{
                  backgroundColor: isGreenCorridor || isGreenStart ? greenConfig.seatColor : 'var(--track-cell)',
                  borderColor: 'var(--grid-line)',
                }}
              >
                {isStar && renderSafeStar()}
                {isFreezeStar && renderFreezeStar()}
                {isJumpIcon && renderJumpIcon(trackIdx)}
                {isGreenStart && (
                  <ArrowDown
                    className="w-3.5 h-3.5 stroke-[3] drop-shadow"
                    style={{ color: greenConfig.textColor }}
                  />
                )}
                {isArrowTop && !isFreezeStar && !isJumpIcon && (
                  <ArrowDown
                    className="w-4 h-4 stroke-[3] drop-shadow"
                    style={{ color: 'var(--grid-line)' }}
                  />
                )}
                {isGreenCorridor && row === 1 && isGreenLocked && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="p-0.5 rounded-full bg-slate-900/80 border border-amber-400/90 shadow-md flex items-center justify-center animate-pulse">
                      <Lock className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
                    </div>
                  </div>
                )}
                {isGreenCorridor && row === 1 && unlockedPlayerColor === 'GREEN' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="p-0.5 rounded-full bg-emerald-500/90 border border-emerald-300 shadow-lg flex items-center justify-center animate-bounce scale-125">
                      <Unlock className="w-4 h-4 text-white drop-shadow" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ===================== 3. GREEN YARD (Top-Right 6x6) ===================== */}
        <div
          className="col-span-6 row-span-6 flex flex-col items-center justify-between p-1.5 sm:p-2 border-b-2 border-l-2 transition-colors duration-300"
          style={{
            backgroundColor: greenConfig.baseColor,
            borderColor: 'var(--grid-line)',
          }}
        >
          {/* Player Name at top of yard */}
          <div
            className={`w-full text-center font-black ${greenConfig.textSize} tracking-wide capitalize drop-shadow truncate px-1 leading-tight`}
            style={{ color: greenConfig.textColor }}
          >
            {greenConfig.isActive ? greenConfig.name : ''}
          </div>

          {/* White square base with 4 colored sockets or Rank Badge */}
          {renderYardBase('GREEN', greenConfig)}
          <div className="h-0.5" />
        </div>

        {/* ===================== 4. LEFT ARM (Rows 6-8, Cols 0-5) ===================== */}
        <div
          className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2"
          style={{ borderColor: 'var(--grid-line)' }}
        >
          {Array.from({ length: 18 }).map((_, i) => {
            const rowInArm = Math.floor(i / 6);
            const col = i % 6;

            // Red Home Corridor (center row: row 1 in arm, cols 1..5)
            const isRedCorridor = rowInArm === 1 && col > 0;
            // Red Start Cell: row 0 in arm, col 1
            const isRedStart = rowInArm === 0 && col === 1;
            // Safe Star Cell: row 2 in arm, col 2
            const isStar = rowInArm === 2 && col === 2;
            // Directional arrow at start of corridor (row 1, col 0)
            const isArrowLeft = rowInArm === 1 && col === 0;

            const trackIdx = GLOBAL_TRACK.findIndex(c => c.row === (6 + rowInArm) && c.col === col);
            const isFreezeStar = freezeStarIndices.includes(trackIdx);
            const isJumpIcon = (jumpIconIndices && jumpIconIndices.length > 0) ? jumpIconIndices.includes(trackIdx) : jumpIconIndex === trackIdx;

            return (
              <div
                key={`left-${i}`}
                className="border flex items-center justify-center relative"
                style={{
                  backgroundColor: isRedCorridor || isRedStart ? redConfig.seatColor : 'var(--track-cell)',
                  borderColor: 'var(--grid-line)',
                }}
              >
                {isStar && renderSafeStar()}
                {isFreezeStar && renderFreezeStar()}
                {isJumpIcon && renderJumpIcon(trackIdx)}
                {isRedStart && (
                  <ArrowRight
                    className="w-3.5 h-3.5 stroke-[3] drop-shadow"
                    style={{ color: redConfig.textColor }}
                  />
                )}
                {isArrowLeft && !isFreezeStar && !isJumpIcon && (
                  <ArrowRight
                    className="w-4 h-4 stroke-[3] drop-shadow"
                    style={{ color: 'var(--grid-line)' }}
                  />
                )}
                {isRedCorridor && col === 1 && isRedLocked && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="p-0.5 rounded-full bg-slate-900/80 border border-amber-400/90 shadow-md flex items-center justify-center animate-pulse">
                      <Lock className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
                    </div>
                  </div>
                )}
                {isRedCorridor && col === 1 && unlockedPlayerColor === 'RED' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="p-0.5 rounded-full bg-emerald-500/90 border border-emerald-300 shadow-lg flex items-center justify-center animate-bounce scale-125">
                      <Unlock className="w-4 h-4 text-white drop-shadow" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ===================== 5. CENTER HOME TRIANGLES (Rows 6-8, Cols 6-8) ===================== */}
        <div
          className="col-span-3 row-span-3 relative overflow-hidden border-2"
          style={{
            backgroundColor: 'var(--grid-line)',
            borderColor: 'var(--grid-line)',
          }}
        >
          {/* Top (Green) Triangle */}
          <div 
            className="absolute inset-0 transition-colors duration-300"
            style={{ 
              backgroundColor: greenConfig.seatColor,
              clipPath: 'polygon(0 0, 100% 0, 50% 50%)' 
            }}
          />
          {/* Right (Yellow/Purple) Triangle */}
          <div 
            className="absolute inset-0 transition-colors duration-300"
            style={{ 
              backgroundColor: yellowConfig.seatColor,
              clipPath: 'polygon(100% 0, 100% 100%, 50% 50%)' 
            }}
          />
          {/* Bottom (Blue) Triangle */}
          <div 
            className="absolute inset-0 transition-colors duration-300"
            style={{ 
              backgroundColor: blueConfig.seatColor,
              clipPath: 'polygon(0 100%, 100% 100%, 50% 50%)' 
            }}
          />
          {/* Left (Red) Triangle */}
          <div 
            className="absolute inset-0 transition-colors duration-300"
            style={{ 
              backgroundColor: redConfig.seatColor,
              clipPath: 'polygon(0 0, 0 100%, 50% 50%)' 
            }}
          />
        </div>

        {/* ===================== 6. RIGHT ARM (Rows 6-8, Cols 9-14) ===================== */}
        <div
          className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2"
          style={{ borderColor: 'var(--grid-line)' }}
        >
          {Array.from({ length: 18 }).map((_, i) => {
            const rowInArm = Math.floor(i / 6);
            const col = i % 6;

            // Seat 2 Yellow Home Corridor (center row: row 1 in arm, cols 0..4)
            const isYellowCorridor = rowInArm === 1 && col < 5;
            // Seat 2 Yellow Start Cell: row 2 in arm, col 4 (row 8, col 13)
            const isYellowStart = rowInArm === 2 && col === 4;
            // Safe Star Cell: row 0 in arm, col 3 (row 6, col 12)
            const isStar = rowInArm === 0 && col === 3;
            // Directional arrow at end of corridor (row 1, col 5)
            const isArrowRight = rowInArm === 1 && col === 5;

            const trackIdx = GLOBAL_TRACK.findIndex(c => c.row === (6 + rowInArm) && c.col === (9 + col));
            const isFreezeStar = freezeStarIndices.includes(trackIdx);
            const isJumpIcon = (jumpIconIndices && jumpIconIndices.length > 0) ? jumpIconIndices.includes(trackIdx) : jumpIconIndex === trackIdx;

            return (
              <div
                key={`right-${i}`}
                className="border flex items-center justify-center relative"
                style={{
                  backgroundColor: isYellowCorridor || isYellowStart ? yellowConfig.seatColor : 'var(--track-cell)',
                  borderColor: 'var(--grid-line)',
                }}
              >
                {isStar && renderSafeStar()}
                {isFreezeStar && renderFreezeStar()}
                {isJumpIcon && renderJumpIcon(trackIdx)}
                {isYellowStart && (
                  <ArrowLeft
                    className="w-3.5 h-3.5 stroke-[3] drop-shadow"
                    style={{ color: yellowConfig.textColor }}
                  />
                )}
                {isArrowRight && !isFreezeStar && !isJumpIcon && (
                  <ArrowLeft
                    className="w-4 h-4 stroke-[3] drop-shadow"
                    style={{ color: 'var(--grid-line)' }}
                  />
                )}
                {isYellowCorridor && col === 4 && isYellowLocked && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="p-0.5 rounded-full bg-slate-900/80 border border-amber-400/90 shadow-md flex items-center justify-center animate-pulse">
                      <Lock className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
                    </div>
                  </div>
                )}
                {isYellowCorridor && col === 4 && unlockedPlayerColor === 'YELLOW' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="p-0.5 rounded-full bg-emerald-500/90 border border-emerald-300 shadow-lg flex items-center justify-center animate-bounce scale-125">
                      <Unlock className="w-4 h-4 text-white drop-shadow" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ===================== 7. BLUE YARD (Bottom-Left 6x6) ===================== */}
        <div
          className="col-span-6 row-span-6 flex flex-col items-center justify-between p-1.5 sm:p-2 border-t-2 border-r-2 transition-colors duration-300"
          style={{
            backgroundColor: blueConfig.baseColor,
            borderColor: 'var(--grid-line)',
          }}
        >
          <div className="h-0.5" />
          {/* White square base with 4 colored sockets or Rank Badge */}
          {renderYardBase('BLUE', blueConfig)}

          {/* Player Name at bottom of yard */}
          <div
            className={`w-full text-center font-black ${blueConfig.textSize} tracking-wide capitalize drop-shadow truncate px-1 leading-tight`}
            style={{ color: blueConfig.textColor }}
          >
            {blueConfig.isActive ? blueConfig.name : ''}
          </div>
        </div>

        {/* ===================== 8. BOTTOM ARM (Rows 9-14, Cols 6-8) ===================== */}
        <div
          className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2"
          style={{ borderColor: 'var(--grid-line)' }}
        >
          {Array.from({ length: 18 }).map((_, i) => {
            const rowInArm = Math.floor(i / 3);
            const colInArm = i % 3;

            // Blue Home Corridor (center column: col 1 in arm, rows 0..4)
            const isBlueCorridor = colInArm === 1 && rowInArm < 5;
            // Blue Start Cell: row 4 in arm, col 0 (row 13, col 6)
            const isBlueStart = rowInArm === 4 && colInArm === 0;
            // Safe Star Cell: row 3 in arm, col 2 (row 12, col 8)
            const isStar = rowInArm === 3 && colInArm === 2;
            // Directional arrow at bottom of corridor (row 5 in arm, col 1)
            const isArrowBottom = rowInArm === 5 && colInArm === 1;

            const trackIdx = GLOBAL_TRACK.findIndex(c => c.row === (9 + rowInArm) && c.col === (6 + colInArm));
            const isFreezeStar = freezeStarIndices.includes(trackIdx);
            const isJumpIcon = (jumpIconIndices && jumpIconIndices.length > 0) ? jumpIconIndices.includes(trackIdx) : jumpIconIndex === trackIdx;

            return (
              <div
                key={`bottom-${i}`}
                className="border flex items-center justify-center relative"
                style={{
                  backgroundColor: isBlueCorridor || isBlueStart ? blueConfig.seatColor : 'var(--track-cell)',
                  borderColor: 'var(--grid-line)',
                }}
              >
                {isStar && renderSafeStar()}
                {isFreezeStar && renderFreezeStar()}
                {isJumpIcon && renderJumpIcon(trackIdx)}
                {isBlueStart && (
                  <ArrowUp
                    className="w-3.5 h-3.5 stroke-[3] drop-shadow"
                    style={{ color: blueConfig.textColor }}
                  />
                )}
                {isArrowBottom && !isFreezeStar && !isJumpIcon && (
                  <ArrowUp
                    className="w-4 h-4 stroke-[3] drop-shadow"
                    style={{ color: 'var(--grid-line)' }}
                  />
                )}
                {isBlueCorridor && rowInArm === 4 && isBlueLocked && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className="p-0.5 rounded-full bg-slate-900/80 border border-amber-400/90 shadow-md flex items-center justify-center animate-pulse">
                      <Lock className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
                    </div>
                  </div>
                )}
                {isBlueCorridor && rowInArm === 4 && unlockedPlayerColor === 'BLUE' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="p-0.5 rounded-full bg-emerald-500/90 border border-emerald-300 shadow-lg flex items-center justify-center animate-bounce scale-125">
                      <Unlock className="w-4 h-4 text-white drop-shadow" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ===================== 9. YELLOW YARD (Bottom-Right 6x6) ===================== */}
        <div
          className="col-span-6 row-span-6 flex flex-col items-center justify-between p-1.5 sm:p-2 border-t-2 border-l-2 transition-colors duration-300"
          style={{
            backgroundColor: yellowConfig.baseColor,
            borderColor: 'var(--grid-line)',
          }}
        >
          <div className="h-0.5" />
          {/* White square base with 4 colored sockets or Rank Badge */}
          {renderYardBase('YELLOW', yellowConfig)}

          {/* Player Name at bottom of yard */}
          <div
            className={`w-full text-center font-black ${yellowConfig.textSize} tracking-wide capitalize truncate px-1 leading-tight`}
            style={{ color: yellowConfig.textColor }}
          >
            {yellowConfig.isActive ? yellowConfig.name : ''}
          </div>
        </div>

      </div>
      {/* ^ end of the clipped board grid (background layer: rounded corners + overflow-hidden live here) */}

      {/* ===================== 10. PAWNS LAYER (Absolute Overlay) =====================
          Rendered OUTSIDE the overflow-hidden grid and above it (z-30), so a token standing on an edge
          cell (e.g. the top row) is drawn in full instead of being clipped at the board border.
          The inset equals the wrapper padding (p-1 / sm:p-1.5) + the 3px board border, so the percentage
          coordinates still line up exactly with the 15x15 grid cells underneath. */}
      <div className="absolute inset-[7px] sm:inset-[9px] z-30 pointer-events-none">
        <div ref={tokenLayer} className="absolute inset-0 pointer-events-none">
          {Object.entries(pawnsByCell).map(([cellKey, items]) => {
            const hasStack = items.length >= 2;
            return items.map((item, itemIdx) => {
              const { player, pawn, coord, isLegal, isFriendlyKill, colorHex } = item;
              const offset = getClusterOffset(itemIdx, items.length);

              // Percentage coordinates on 15x15 board
              const leftPercent = ((coord.col + 0.5) / 15) * 100;
              const topPercent = ((coord.row + 0.5) / 15) * 100;

              return (
                <div
                  key={`${player.id}-${pawn.id}`}
                  style={{
                    left: `${leftPercent}%`,
                    top: `${topPercent}%`,
                    transform: `translate(-50%, -58%) translate(${offset.x}px, ${offset.y - getTokenBoardLiftPx(player.tokenId || selectedTokenId, 'track')}px) scale(${offset.scale})`,
                    zIndex: isLegal ? 45 : 20 + itemIdx,
                  }}
                  className="absolute pointer-events-auto"
                  onClick={() => {
                    if (isLegal) onPawnClick(pawn.id);
                  }}
                >
                  <div
                    className={`relative flex items-center justify-center transition-transform ${
                      isLegal ? 'cursor-pointer pawn-movable' : ''
                    }`}
                  >
                    {/* Token Graphic: a frozen token is drawn as a block of ice (no label above it) */}
                    {(() => {
                      const tokenType = item.player.tokenId || selectedTokenId || 'pin';
                      const sizeCls = 'w-[36px] h-[42px] sm:w-[31px] sm:h-[36px]';
                      const isThawing = !pawn.isFrozen && thawing.has(`${player.color}-${pawn.id}`);
                      return (
                        <div className="relative">
                          <div
                            className={pawn.isFrozen ? 'frozen-token-body' : ''}
                            style={pawn.isFrozen ? undefined : { filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))' }}
                          >
                            <TokenPreviewSVG
                              tokenType={tokenType}
                              color={item.player.color}
                              customHex={colorHex}
                              className={sizeCls}
                              spinRing={isLegal}
                            />
                          </div>
                          {(pawn.isFrozen || isThawing) && (
                            <FrozenIce
                              phase={pawn.isFrozen ? 'frozen' : 'thaw'}
                              tokenType={tokenType}
                              color={item.player.color}
                              customHex={colorHex}
                              className={sizeCls}
                            />
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            });
          })}

          {/* Actively Animating Pawn (hop / unlock / capture rewind): GPU transform keyframes via SmoothToken */}
          {animatingPawn && (() => {
            const animHex = getQuadrantConfig(animatingPawn.color).seatColor;
            const animPlayer = players.find(p => p.color === animatingPawn.color);
            const target = toPoint(animatingPawn.color, animatingPawn.pawnId, animatingPawn.coord);
            const kind: MotionKind = animatingPawn.isRewinding
              ? 'rewind'
              : animatingPawn.isUnlocking
                ? 'unlock'
                : 'hop';
            const durationMs = animatingPawn.durationMs
              ?? (kind === 'unlock' ? getUnlockMs(pawnSpeedMs) : kind === 'rewind' ? 40 : pawnSpeedMs);

            return (
              <SmoothToken
                key={`${animatingPawn.color}-${animatingPawn.pawnId}`}
                x={target.x}
                y={target.y}
                kind={kind}
                durationMs={durationMs}
                path={animatingPawn.rewindPath?.map(c => toPoint(animatingPawn.color, animatingPawn.pawnId, c))}
                arcPx={11}
                zIndex={60}
                onArrive={onPawnArrive}
              >
                <div
                  className="absolute left-0 top-0"
                  style={{
                    transform: `translate(-50%, -58%) translateY(${-getTokenBoardLiftPx(animPlayer?.tokenId || selectedTokenId, 'track')}px)`,
                  }}
                >
                  <div className="relative">
                    <TokenPreviewSVG
                      tokenType={animPlayer?.tokenId || selectedTokenId || 'pin'}
                      color={animatingPawn.color}
                      customHex={animPlayer?.tokenColorHex || animHex}
                      className="w-[36px] h-[42px] sm:w-[31px] sm:h-[36px]"
                      spinRing={false}
                    />
                    {/* a frozen token that gets killed: its ice cracks and flies apart as it leaves */}
                    {animatingPawn.isRewinding && animPlayer?.pawns.find(pw => pw.id === animatingPawn.pawnId)?.isFrozen && (
                      <FrozenIce
                        phase="shatter"
                        tokenType={animPlayer?.tokenId || selectedTokenId || 'pin'}
                        color={animatingPawn.color}
                        customHex={animPlayer?.tokenColorHex || animHex}
                        className="w-[36px] h-[42px] sm:w-[31px] sm:h-[36px]"
                      />
                    )}
                  </div>
                </div>
              </SmoothToken>
            );
          })()}

          {/* Landing sparkles on the common track: a soft glow and a few tiny twinkles under the token */}
          {sparkles.map(sp => (
            <div
              key={sp.id}
              className="absolute pointer-events-none"
              style={{
                left: `${((sp.col + 0.5) / 15) * 100}%`,
                top: `${((sp.row + 0.5) / 15) * 100}%`,
                width: 0,
                height: 0,
                zIndex: 58,
              }}
            >
              <span className="track-sparkle-glow" style={{ animationDelay: `${sp.delayMs}ms` }} />
              {SPARKLE_DOTS.map(([dx, dy], i) => (
                <span
                  key={i}
                  className="track-sparkle-dot"
                  style={{
                    ['--sx' as string]: `${dx}px`,
                    ['--sy' as string]: `${dy}px`,
                    animationDelay: `${sp.delayMs + i * 25}ms`,
                  }}
                />
              ))}
            </div>
          ))}

          {/* Unlock burst: a ring in the player's colour opens on the start cell as the token lands */}
          {animatingPawn?.isUnlocking && (
            <div
              key={`unlock-ring-${animatingPawn.color}-${animatingPawn.pawnId}`}
              className="absolute pointer-events-none unlock-ring"
              style={{
                left: `${((animatingPawn.coord.col + 0.5) / 15) * 100}%`,
                top: `${((animatingPawn.coord.row + 0.5) / 15) * 100}%`,
                width: `${100 / 15}%`,
                aspectRatio: '1 / 1',
                zIndex: 59,
                color: players.find(p => p.color === animatingPawn.color)?.tokenColorHex || getQuadrantConfig(animatingPawn.color).seatColor,
                animationDelay: `${Math.round((animatingPawn.durationMs ?? getUnlockMs(pawnSpeedMs)) * 0.78)}ms`,
              }}
            />
          )}
        </div>

      </div>
    </div>
  );
};
