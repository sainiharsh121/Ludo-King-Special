import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MatchSeat } from '../utils/playerStats';
import type { MatchReward } from '../utils/rewards';
import { MoreVertical, LogOut, UserMinus } from 'lucide-react';
import { Player, PlayerColor } from '../types/ludo';
import { TokenPreviewSVG } from './TokenPreviewSVG';
import { SmoothToken } from './SmoothToken';
import { MotionKind } from '../utils/tokenMotion';
import { SnakeBoardView } from './SnakeBoardView';
import { SnakePlayerHUD, HudSlot } from './SnakePlayerHUD';
import { SnakeGameOverModal, SnakeResultRow } from './SnakeGameOverModal';
import { ExitPlayerModal } from './ExitPlayerModal';
import { soundEngine } from '../utils/soundEngine';
import { useBackHandler } from '../utils/nativeNavigation';
import { createPRNG } from '../engine/rng';
import { createDiceMemory, rollSnakeDie } from '../utils/kindDice';
import { cellCenter } from '../snake/boardGeometry';
import { getBoard, loadSnakeBoardId } from '../snake/boards';
import { loadSnakeRules } from '../snake/rules';
import { createGame, applyRoll, removePlayer, pickFirstSeat, roundsUntilHeadsMove, SnakeGameState } from '../snake/engine';
import { buildPlayback, PlayStep } from '../snake/playback';
import { BoardLayout, SnakeRules } from '../snake/types';
import { loadSnakeSetup, playerName, SnakePlayerCount } from '../utils/snakeSetup';

interface SnakeGameScreenProps {
  /** Leave the match (Exit, or Exit on the game-over card). */
  onExit: () => void;
  /** Called once when a game finishes, with every seat's result (for XP and levels). */
  onMatchFinished?: (seats: MatchSeat[]) => void;
  /** Coins of the finished match, for the results. */
  reward?: MatchReward | null;
  /** Keep the results card closed while something above it (the level-up card) is open. */
  holdResults?: boolean;
}

/** Seat -> Ludo colour name (only used by the token artwork as a fallback; the picked hex wins). */
const SEAT_COLORS: PlayerColor[] = ['RED', 'GREEN', 'YELLOW', 'BLUE'];

/** Corner of each seat, clockwise in turn order (2 players sit diagonally, like Ludo). */
const SLOTS: Record<SnakePlayerCount, HudSlot[]> = {
  2: ['top-left', 'bottom-right'],
  3: ['top-left', 'top-right', 'bottom-right'],
  4: ['top-left', 'top-right', 'bottom-right', 'bottom-left'],
};

const HOP_MS = 230;
/** Entering the board from the waiting lane: one slow, high jump onto START. */
const ENTER_MS = 620;
const LADDER_MS = 700;
const SNAKE_MS = 850;

/** Fraction of the board area kept free on the left: tokens that have not entered yet wait there, beside the START square. */
const LANE = 0.1;
/** Token width as a percent of the board width. */
const TOKEN_W = 8.5;
/** Vertical gap between waiting tokens (percent of the board height). */
const WAIT_STEP = 7.6;

/** Tokens sharing a square are spread a little (percent of the board width). */
const SHARE_OFFSETS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1.7, 0], [1.7, 0]],
  3: [[-2.6, 0], [0, 0], [2.6, 0]],
  4: [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]],
};

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Resolves on the next painted frame, so a sound can start together with the movement the user actually sees. */
const nextPaint = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

function startGame(board: BoardLayout, count: SnakePlayerCount, rules: SnakeRules, rng: ReturnType<typeof createPRNG>): SnakeGameState {
  const { seat } = pickFirstSeat(count, rng);
  return createGame({ board, playerCount: count, rules, firstSeat: seat });
}

/**
 * The Snakes & Ladders game: Ludo-style corner HUDs (token box, dice box, player name), the board with the
 * tokens on it, the 3-dot menu (Exit Player / Exit) and a results card when the match ends.
 * The rules engine decides everything; this screen only plays the engine's events back as animation.
 */
export const SnakeGameScreen: React.FC<SnakeGameScreenProps> = ({ onExit, onMatchFinished, reward = null, holdResults = false }) => {
  const [setup] = useState(loadSnakeSetup);
  const [boardId] = useState(loadSnakeBoardId);
  const rng = useRef(createPRNG(Date.now() ^ 0x5a17c3d9)).current;
  const diceMemory = useRef(createDiceMemory());
  const alive = useRef(true);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const onMatchFinishedRef = useRef(onMatchFinished);
  onMatchFinishedRef.current = onMatchFinished;

  const count = setup.playerCount;
  const names = useMemo(() => Array.from({ length: count }, (_, i) => playerName(setup.names, i)), [setup.names, count]);
  const slots = SLOTS[count];

  const [game, setGame] = useState<SnakeGameState>(() => startGame(getBoard(boardId), count, loadSnakeRules(), rng));
  const [shownBoard, setShownBoard] = useState<BoardLayout>(game.board);
  const [shown, setShown] = useState<number[]>(() => game.players.map(p => p.position));
  /** How the moving seat travels on its next position change; every other seat just glides out of the way. */
  const [motion, setMotion] = useState<{ seat: number; kind: MotionKind; ms: number }>({ seat: -1, kind: 'hop', ms: HOP_MS });
  const [diceValue, setDiceValue] = useState(1);
  const [isRolling, setIsRolling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exitPlayerOpen, setExitPlayerOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [gameOverOpen, setGameOverOpen] = useState(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Turn sound when the turn passes to someone else.
  const lastSeat = useRef(game.current);
  useEffect(() => {
    if (game.current !== lastSeat.current && game.status === 'playing') soundEngine.playTurnSound();
    lastSeat.current = game.current;
  }, [game.current, game.status]);

  const setSeatPos = (seat: number, square: number) => setShown(prev => prev.map((p, i) => (i === seat ? square : p)));

  /** Pending "token arrived" waiters per seat, resolved by SmoothToken when the seat's move animation finishes. */
  const arriveWaiters = useRef<Record<number, (() => void)[]>>({});
  const onArrive = (seat: number) => {
    const list = arriveWaiters.current[seat] ?? [];
    arriveWaiters.current[seat] = [];
    list.forEach(resolve => resolve());
  };

  /**
   * Waits until the seat's token has really finished its move (the animation's finish), instead of trusting a timer
   * alone: on a slow phone the move runs late, and a bare timer would pass the turn while the token is still moving.
   * Falls back to a timer if no arrival ever comes.
   */
  const waitGlide = (seat: number, ms: number) =>
    new Promise<void>(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(fallback);
        resolve();
      };
      const fallback = setTimeout(finish, ms + 1500);
      (arriveWaiters.current[seat] ??= []).push(finish);
    });

  /** Plays the steps one after another, then settles the screen on the engine's final state. */
  const play = async (steps: PlayStep[], finalState: SnakeGameState): Promise<void> => {
    for (const step of steps) {
      if (!alive.current) return;
      switch (step.type) {
        case 'enter':
          setMotion({ seat: step.seat, kind: 'unlock', ms: ENTER_MS });
          setSeatPos(step.seat, 1);
          await waitGlide(step.seat, ENTER_MS);
          soundEngine.playPawnStep(); // the step sound lands with the token
          await sleep(60);
          break;
        case 'hop':
          setMotion({ seat: step.seat, kind: 'hop', ms: HOP_MS });
          for (let i = 0; i < step.path.length; i++) {
            if (!alive.current) return;
            setSeatPos(step.seat, step.path[i]);
            await waitGlide(step.seat, HOP_MS);
            if (!alive.current) return;
            // The sound plays when the token lands on the square, not when the move is ordered.
            if (step.backward) soundEngine.playRewindStep(i, step.path.length);
            else soundEngine.playPawnStep();
            await sleep(20);
          }
          break;
        case 'slide': {
          const ms = step.kind === 'ladder' ? LADDER_MS : SNAKE_MS;
          setMotion({ seat: step.seat, kind: 'slide', ms });
          setSeatPos(step.seat, step.to);
          await nextPaint(); // sound starts with the first visible movement
          if (step.kind === 'ladder') soundEngine.playSafeStarSound();
          else soundEngine.playCaptureSound();
          await waitGlide(step.seat, ms); // the turn only moves on once the token has really arrived
          await sleep(120);
          break;
        }
        case 'remove':
          setMotion({ seat: step.seat, kind: 'glide', ms: 420 });
          setSeatPos(step.seat, 0);
          await sleep(220);
          break;
        case 'freeze':
          soundEngine.playFreezeSound();
          break;
        case 'headsMoved':
          setShownBoard(finalState.board);
          soundEngine.playJumpSound();
          await sleep(350);
          break;
        case 'toast':
          // No text on the board any more; keep the pause and the Red Jump sound.
          if (/^Red Jump!/.test(step.text)) soundEngine.playJumpSound();
          await sleep(step.tone === 'info' ? 450 : 600);
          break;
      }
    }
    if (!alive.current) return;
    setShown(finalState.players.map(p => (p.left ? 0 : p.position)));
    setShownBoard(finalState.board);
    setGame(finalState);
    if (finalState.status === 'finished') {
      onMatchFinishedRef.current?.(finalState.players.map((p, seat) => {
        const place = finalState.winners.indexOf(seat);
        return { name: names[seat], rank: place >= 0 ? place + 1 : null, exited: !!p.left, isBot: false };
      }));
      await sleep(500);
      if (alive.current) setGameOverOpen(true);
    }
  };

  const handleRoll = async () => {
    if (busy || game.status !== 'playing') return;
    setBusy(true);
    const value = rollSnakeDie(diceMemory.current, game.current, game.players[game.current], rng);
    setDiceValue(value);
    setIsRolling(true);
    await sleep(300);
    if (!alive.current) return;
    setIsRolling(false);
    const result = applyRoll(game, value, rng);
    await play(buildPlayback(result.events, names), result.state);
    if (alive.current) setBusy(false);
  };

  // ---- Exit Player: ExitPlayerModal works on the Ludo Player type, so each seat is adapted to it ----
  const inPlaySeats = game.players.map((p, i) => ({ p, i })).filter(x => x.p.rank === null && !x.p.left);
  const exitablePlayers: Player[] = inPlaySeats.map(({ i }) => ({
    id: `seat-${i}`,
    name: names[i],
    color: SEAT_COLORS[i],
    tokenColorHex: setup.hexes[i],
    tokenId: setup.token,
    avatar: '',
    pawns: [],
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  }));

  const handleConfirmExitPlayer = async (id: string) => {
    const seat = Number(id.replace('seat-', ''));
    if (busy || !Number.isInteger(seat)) return;
    soundEngine.playButtonClick();
    setExitPlayerOpen(false);
    setBusy(true);
    const result = removePlayer(game, seat, rng);
    await play(buildPlayback(result.events, names), result.state);
    if (alive.current) setBusy(false);
  };

  const handleRematch = () => {
    const next = startGame(getBoard(boardId), count, loadSnakeRules(), rng);
    diceMemory.current = createDiceMemory();
    setGame(next);
    setShownBoard(next.board);
    setShown(next.players.map(p => p.position));
    setMotion({ seat: -1, kind: 'hop', ms: HOP_MS });
    setDiceValue(1);
    setGameOverOpen(false);
    setBusy(false);
  };

  // ---- back button / popups (stable callbacks so the Android back stack keeps its order) ----
  const openExitConfirm = useCallback(() => setExitConfirmOpen(true), []);
  const closeExitConfirm = useCallback(() => setExitConfirmOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeExitPlayer = useCallback(() => {
    soundEngine.playButtonClick();
    setExitPlayerOpen(false);
  }, []);
  const leave = useCallback(() => onExitRef.current(), []);
  useBackHandler(true, openExitConfirm);
  useBackHandler(menuOpen, closeMenu);
  useBackHandler(exitConfirmOpen, closeExitConfirm);

  // ---- board overlay: where every token stands ----
  // Tokens still off the board (square 0) wait to the left of the START square (square 1), stacked upwards.
  const visible = game.players
    .map((p, i) => ({ seat: i, square: shown[i] ?? 0, left: !!p.left }))
    .filter(t => !t.left);
  const waiting = visible.filter(t => t.square === 0);
  const startY = ((4 + cellCenter(1).y) / 108) * 100;
  /** Board percent -> percent of the whole area (board plus the waiting lane on its left). */
  const areaX = (boardX: number) => LANE * 100 + boardX * (1 - LANE);
  const tokenPlacement = (seat: number, square: number) => {
    if (square === 0) {
      const idx = Math.max(0, waiting.findIndex(t => t.seat === seat));
      return { x: (LANE * 100) / 2, y: startY - idx * WAIT_STEP };
    }
    const group = visible.filter(t => t.square === square);
    const idx = group.findIndex(t => t.seat === seat);
    const [dx, dy] = (SHARE_OFFSETS[Math.min(4, group.length)] ?? SHARE_OFFSETS[1])[Math.max(0, idx)];
    const c = cellCenter(square);
    return { x: areaX(((4 + c.x) / 108) * 100 + dx), y: ((4 + c.y) / 108) * 100 + dy };
  };

  const headsIn = roundsUntilHeadsMove(game);
  const seatAt = (slot: HudSlot) => slots.indexOf(slot);
  const canRollSeat = (seat: number) =>
    !busy && game.status === 'playing' && game.current === seat && game.players[seat].rank === null && !game.players[seat].left;

  const renderHud = (slot: HudSlot) => {
    const seat = seatAt(slot);
    if (seat < 0) return <div key={slot} className="invisible w-full" />;
    const p = game.players[seat];
    return (
      <SnakePlayerHUD
        key={slot}
        name={names[seat]}
        hex={setup.hexes[seat]}
        tokenId={setup.token}
        seatColor={SEAT_COLORS[seat]}
        slot={slot}
        isActiveTurn={game.status === 'playing' && game.current === seat}
        canRoll={canRollSeat(seat)}
        diceValue={diceValue}
        isRolling={isRolling && game.current === seat}
        onRoll={handleRoll}
        position={shown[seat] ?? 0}
        rank={p.rank}
        left={!!p.left}
        frozen={p.skipNext}
        needsOne={p.mustRollOne}
      />
    );
  };

  const results: SnakeResultRow[] = [
    ...game.winners.map((seat, i) => ({ seat, name: names[seat], hex: setup.hexes[seat], seatColor: SEAT_COLORS[seat], rank: i + 1 as number | null })),
    ...game.players.map((p, seat) => ({ p, seat })).filter(x => x.p.left).map(({ seat }) => ({ seat, name: names[seat], hex: setup.hexes[seat], seatColor: SEAT_COLORS[seat], rank: null as number | null })),
  ];

  return (
    <div className="relative w-full h-full ludo-king-match-bg game-safe text-ui-100 flex flex-col justify-between p-1.5 sm:p-2.5 select-none overflow-y-auto" data-testid="snake-game">
      {/* header */}
      <header className="w-full flex items-center justify-center px-2.5 py-2 rounded-2xl bg-ui-900/80 border border-ui-700/60 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-black tracking-wide text-ink flex items-center gap-1.5">
            SNAKES &amp; LADDERS
            <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 light:text-emerald-800 font-bold border border-emerald-400/30">
              {shownBoard.name}
            </span>
            {headsIn !== null && game.status === 'playing' && (
              <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 light:text-rose-700 font-bold border border-rose-400/30">
                Snakes move in {headsIn}
              </span>
            )}
          </span>
        </div>
      </header>

      <main className="w-full flex-1 flex flex-col justify-center my-1 sm:my-1.5">
        {/* top HUDs */}
        <div className="grid grid-cols-2 gap-3 mb-1.5 sm:mb-2 px-1">
          {renderHud('top-left')}
          {renderHud('top-right')}
        </div>

        {/* board + tokens */}
        <div className="relative w-full" style={{ paddingLeft: `${LANE * 100}%` }}>
          <SnakeBoardView layout={shownBoard} showNumbers className="rounded-xl" label={`${shownBoard.name} game board`} />

          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {visible.map(t => {
              const pos = tokenPlacement(t.seat, t.square);
              const isTurn = game.status === 'playing' && game.current === t.seat;
              const frozen = game.players[t.seat].skipNext && t.square > 0;
              return (
                <SmoothToken
                  key={t.seat}
                  x={pos.x}
                  y={pos.y}
                  kind={motion.seat === t.seat ? motion.kind : 'glide'}
                  durationMs={motion.seat === t.seat ? motion.ms : HOP_MS}
                  arcPx={9}
                  zIndex={motion.seat === t.seat ? 40 : isTurn ? 30 : 20 + t.seat}
                  onArrive={() => onArrive(t.seat)}
                >
                  <div
                    className="absolute left-0 top-0"
                    style={{
                      // the moving point is 0x0, so size the token from the board area's width (--layer-w)
                      width: `calc(var(--layer-w) * ${(TOKEN_W * (1 - LANE)) / 100})`,
                      aspectRatio: '6 / 7',
                      transform: 'translate(-50%, -62%)',
                    }}
                  >
                    <div
                      className="w-full h-full"
                      style={{
                        filter: frozen
                          ? 'drop-shadow(0 0 3px #7dd3fc) drop-shadow(0 0 1px #e0f2fe) saturate(0.55) brightness(1.15)'
                          : isTurn ? 'drop-shadow(0 0 3px var(--accent-gold))' : 'drop-shadow(0 1px 1px rgba(0,0,0,0.6))',
                      }}
                    >
                      <TokenPreviewSVG tokenType={setup.token} color={SEAT_COLORS[t.seat]} customHex={setup.hexes[t.seat]} className="w-full h-full" />
                    </div>
                    {frozen && (
                      <img src="/freeze_crystal.png" alt="" className="absolute -right-1/3 -bottom-1/4 w-[70%] animate-pulse" draggable={false} />
                    )}
                  </div>
                </SmoothToken>
              );
            })}
          </div>
        </div>

        {/* bottom HUDs */}
        <div className="grid grid-cols-2 gap-3 mt-1.5 sm:mt-2 px-1">
          {renderHud('bottom-left')}
          {renderHud('bottom-right')}
        </div>
      </main>

      {/* footer: 3-dot menu + mode badge */}
      <footer className="w-full relative flex items-center justify-center py-1.5 px-2.5 mt-auto min-h-[44px]">
        <div className="absolute left-2.5 bottom-1 z-30">
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              setMenuOpen(prev => !prev);
            }}
            className={`p-2 rounded-xl transition-all shadow-md flex items-center justify-center cursor-pointer border ${
              menuOpen
                ? 'bg-amber-400 text-slate-950 border-amber-300 ring-2 ring-amber-400/50'
                : 'bg-ui-900/90 text-ui-300 hover:text-ink hover:bg-ui-800 border-ui-700/80 backdrop-blur-md'
            }`}
            title="Options"
            aria-label="Game Menu"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={closeMenu} />
              <div className="absolute bottom-full left-0 mb-2 w-40 rounded-2xl bg-ui-900/95 border border-ui-700/90 shadow-2xl backdrop-blur-xl p-1.5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
                {exitablePlayers.length > 1 && game.status === 'playing' && (
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setMenuOpen(false);
                      setExitPlayerOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-300 light:text-amber-800 hover:text-ink hover:bg-amber-500/20 active:bg-amber-500/30 transition-colors cursor-pointer"
                  >
                    <UserMinus className="w-4 h-4 text-amber-400 light:text-amber-700" />
                    <span>Exit Player</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setMenuOpen(false);
                    setExitConfirmOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 light:text-rose-700 hover:text-ink hover:bg-rose-500/20 active:bg-rose-500/30 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-rose-400 light:text-rose-600" />
                  <span>Exit</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-center pointer-events-none select-none">
          <div className="px-4 py-1.5 rounded-full bg-ui-900/60 backdrop-blur-md border border-ink/20 shadow-[0_4px_20px_rgba(0,0,0,0.45)] flex items-center justify-center">
            <span className="text-xs font-black tracking-widest uppercase text-amber-300 light:text-amber-800 drop-shadow-sm">Snakes &amp; Ladders</span>
          </div>
        </div>
      </footer>

      {/* Exit Player: select player -> confirm / back */}
      <ExitPlayerModal
        isOpen={exitPlayerOpen}
        players={exitablePlayers}
        isBusy={busy}
        endsMatchIfRemoved={() => inPlaySeats.length <= 2}
        onConfirm={handleConfirmExitPlayer}
        onClose={closeExitPlayer}
      />

      {/* Exit confirmation */}
      {exitConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-ui-900 border border-ui-700/80 rounded-2xl shadow-2xl p-5 text-center relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
            <h3 className="text-base font-bold text-ink mb-5 relative z-10">Do you want to exit?</h3>
            <div className="flex items-center gap-3 relative z-10">
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  closeExitConfirm();
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-ui-800 hover:bg-ui-700 active:bg-ui-600 text-ui-200 font-bold text-sm border border-ui-700 transition cursor-pointer"
              >
                No
              </button>
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  leave();
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      <SnakeGameOverModal isOpen={gameOverOpen && !holdResults} tokenId={setup.token} rows={results} reward={reward} onRematch={handleRematch} onExit={leave} />
    </div>
  );
};
