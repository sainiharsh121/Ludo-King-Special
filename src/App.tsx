import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  Player, 
  Pawn, 
  PlayerColor, 
  GameRules, 
  TurnPhase, 
  Coordinate, 
  BoardTheme, 
  GameMode, 
  PassNPlaySubMode,
  TokenId,
  AppScreen 
} from './types/ludo';
import { LudoBoard } from './components/LudoBoard';
import { PlayerHUD } from './components/PlayerHUD';
import { SetupModal } from './components/SetupModal';
import { GameOverModal } from './components/GameOverModal';
import { ExitPlayerModal } from './components/ExitPlayerModal';
import { HomeScreen } from './components/HomeScreen';
import { SplashScreen } from './components/SplashScreen';
import { PassNPlaySetupScreen } from './components/PassNPlaySetupScreen';
import { PassNPlayClassicSetupScreen } from './components/PassNPlayClassicSetupScreen';
import { PassNPlayTeamUpSetupScreen } from './components/PassNPlayTeamUpSetupScreen';
import { SnakePage1Screen } from './components/SnakePage1Screen';
import { SnakePage2Screen } from './components/SnakePage2Screen';
import { SnakeGameScreen } from './components/SnakeGameScreen';
import { MobileFrame } from './components/MobileFrame';
import { soundEngine } from './utils/soundEngine';
import { useCoins } from './utils/useCoins';
import { App as CapacitorApp } from '@capacitor/app';
import { setSplashOpen } from './utils/uiMode';
import { useNativeNavigation, BackAction } from './utils/nativeNavigation';
import { canAnimatePages, runPageTransition } from './utils/pageTransition';
import confetti from 'canvas-confetti';
import { 
  getLegalPawns, 
  calculateMoveOutcome, 
  getNextPlayerIndex,
  countActiveRemainingPlayers,
  checkTeamUpWinner,
  createPawns,
  isPlayerFinished,
  getExitablePlayers,
  removePlayerFromMatch
} from './utils/gameRulesEngine';
import { saveCurrentGame } from './utils/savedGamesEngine';
import { chooseBotPawn } from './utils/botAI';
import { createDiceMemory, rollLudoDie } from './utils/kindDice';
import { 
  getStepPath, 
  getReturnPath, 
  getPawnCoordinate, 
  generateRandomHazardIndices,
  getRandomHazardRespawnDelay,
  processHazardRespawns,
  initializeHazardState,
  getOccupiedTrackIndices,
  getHazardLimits,
  generateInitialHazards
} from './utils/boardCoordinates';
import { applyCustomRules, loadCustomRules, loadAdminProfile } from './utils/customSettings';
import { addOwnerXp, ownerSeatOf, recordMatch, MatchSeat } from './utils/playerStats';
import { countForMissions, isComputerMatch, leaveComputerMatch, MatchReward, rewardMatch, startComputerMatch } from './utils/rewards';
import { SpinPrize } from './utils/dailySpin';
import { unlockAvatar } from './utils/avatarShop';
import { createAwardGuard } from './utils/awardOnce';
import { THEME_PRICES, isThemeOwned, markThemeOwned, loadSelectedTheme, saveSelectedTheme } from './utils/themeShop';
import { LevelUpModal } from './components/LevelUpModal';
import { createPRNG } from './engine/rng';
import { MoreVertical, LogOut, Unlock, UserMinus } from 'lucide-react';
import { getUnlockMs } from './utils/tokenMotion';
import { SavedGame } from './types/ludo';

const appRng = createPRNG(Date.now() ^ 0xa5a5a5a5);

const INITIAL_PAWNS = (color: PlayerColor): Pawn[] => [
  { id: 0, color, step: -1, isHome: false },
  { id: 1, color, step: -1, isHome: false },
  { id: 2, color, step: -1, isHome: false },
  { id: 3, color, step: -1, isHome: false },
];

export const ACTIVE_SCREEN_STORAGE_KEY = 'ludo_active_screen';
export const SPLASH_SEEN_STORAGE_KEY = 'ludo_king_splash_seen';
export const ACTIVE_MATCH_STORAGE_KEY = 'ludo_active_match_state';

export interface ActiveMatchState {
  players: Player[];
  rules: GameRules;
  gameMode: GameMode;
  boardTheme: BoardTheme;
  activePlayerIndex: number;
  diceValue: number;
  phase: TurnPhase;
  legalPawnIds: number[];
  friendlyKillPawnIds: number[];
  notification: string | null;
  winningTeam: number | null;
  freezeStarIndices?: number[];
  jumpIconIndex?: number | null;
  jumpIconIndices?: number[];
  dualJumpIndices?: number[];
  freezeStarRespawnTimes?: number[];
  jumpIconRespawnTime?: number | null;
  jumpIconRespawnTimes?: number[];
}

export const getSavedActiveMatch = (): ActiveMatchState | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_MATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.players) && parsed.players.length > 0) {
      return parsed as ActiveMatchState;
    }
  } catch {}
  return null;
};

/**
 * Fresh start on every app launch: whenever the app (or page) is started anew - e.g. the phone app is closed and
 * reopened - any unfinished match and the remembered screen are discarded so the game begins from scratch.
 * Intentionally kept: manually saved games (`ludo_saved_games`), the "splash seen" flag and player preferences.
 * Backgrounding/resuming the app does not reload the page, so a running match is NOT affected by that.
 */
export const resetSessionOnLaunch = (): void => {
  try {
    localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_SCREEN_STORAGE_KEY);
  } catch {}
  try {
    // Drop a stale "#game" / "#pass-classic" hash so it cannot force a screen on launch
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  } catch {}
};
resetSessionOnLaunch();

/**
 * In TEAM_UP (2v2) mode, if the active player has already completed all tokens into home,
 * their dice roll is awarded to their teammate to move the teammate's tokens!
 */
export const getControllingPlayer = (
  currentActivePlayer: Player,
  currentPlayers: Player[],
  mode: GameMode
): Player => {
  if (mode !== 'TEAM_UP') return currentActivePlayer;
  const isFinished = currentActivePlayer.pawns.every(p => p.isHome || p.step >= 56);
  if (isFinished) {
    const partner = currentPlayers.find(
      p => p.team === currentActivePlayer.team && p.id !== currentActivePlayer.id && p.isActive !== false
    );
    if (partner) return partner;
  }
  return currentActivePlayer;
};

/** The splash screen opens first on EVERY app launch (the lobby follows after the player taps in). */
export const getInitialScreen = (): AppScreen => {
  try {
    // 1. Check URL Hash first (e.g. #pass-classic, #pass-team, #pass-n-play, #home, #game, #splash)
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('snake_game')) {
        return 'SNAKE_GAME';
      }
      if (hash.includes('snake_page_2')) {
        return 'SNAKE_PAGE_2';
      }
      if (hash.includes('snake')) {
        return 'SNAKE_PAGE_1';
      }
      if (hash.includes('pass-classic') || hash.includes('classic-setup')) {
        return 'PASS_N_PLAY_CLASSIC_SETUP';
      }
      if (hash.includes('pass-team') || hash.includes('team-up-setup') || hash.includes('teamup') || hash.includes('team-up')) {
        return 'PASS_N_PLAY_TEAM_UP_SETUP';
      }
      if (hash.includes('pass') || hash.includes('setup') || hash.includes('page4') || hash.includes('page-4')) {
        return 'PASS_N_PLAY_SETUP';
      }
      if (hash.includes('home') || hash.includes('lobby') || hash.includes('page3') || hash.includes('page-3') || hash.includes('page2')) {
        return 'HOME';
      }
      if (hash.includes('game') || hash.includes('arena') || hash.includes('play')) {
        return 'GAME';
      }
      if (hash.includes('splash') || hash.includes('intro') || hash.includes('page1') || hash.includes('page-1')) {
        return 'SPLASH';
      }
    }

    // 2. Check localStorage: preserve exact same screen on refresh
    const saved = localStorage.getItem(ACTIVE_SCREEN_STORAGE_KEY) as AppScreen | null;
    if (saved && [
      'SPLASH', 
      'HOME', 
      'PASS_N_PLAY_SETUP', 
      'PASS_N_PLAY_CLASSIC_SETUP', 
      'PASS_N_PLAY_TEAM_UP_SETUP', 
      'SNAKE_PAGE_1',
      'SNAKE_PAGE_2',
      'SNAKE_GAME',
      'GAME'
    ].includes(saved)) {
      return saved;
    }

    // 3. Default: every launch starts on the splash screen (the remembered screen is cleared on launch)
    return 'SPLASH';
  } catch {
    return 'SPLASH';
  }
};

const INITIAL_PLAYERS: Player[] = [
  {
    id: 'p-red',
    name: 'Player 1',
    color: 'RED',
    avatar: '🦁',
    pawns: INITIAL_PAWNS('RED'),
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  },
  {
    id: 'p-green',
    name: 'Player 2',
    color: 'GREEN',
    avatar: '🐯',
    pawns: INITIAL_PAWNS('GREEN'),
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  },
  {
    id: 'p-yellow',
    name: 'Player 3',
    color: 'YELLOW',
    avatar: '🦅',
    pawns: INITIAL_PAWNS('YELLOW'),
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  },
  {
    id: 'p-blue',
    name: 'Player 4',
    color: 'BLUE',
    avatar: '🐉',
    pawns: INITIAL_PAWNS('BLUE'),
    hasCaptured: false,
    consecutiveSixes: 0,
    rank: null,
    isActive: true,
  },
];

export const App: React.FC = () => {
  // Restore active match if ongoing (persisted across page reloads so match never resets)
  const [initialMatch] = useState<ActiveMatchState | null>(() => getSavedActiveMatch());

  // Navigation Screens & Game Modes (persisted so refresh never navigates away)
  const [currentScreen, setScreenNow] = useState<AppScreen>(getInitialScreen);
  /** The page being shown or animated to, so a second tap during the animation does nothing twice. */
  const targetScreenRef = useRef(currentScreen);
  /** Changes the page with the slide animation. */
  const setCurrentScreen = useCallback((next: AppScreen) => {
    const from = targetScreenRef.current;
    if (from === next) return;
    targetScreenRef.current = next;
    runPageTransition(from, next, () => setScreenNow(next));
  }, []);
  const [gameMode, setGameMode] = useState<GameMode>(initialMatch?.gameMode || 'PASS_N_PLAY');
  const [boardTheme, setBoardThemeState] = useState<BoardTheme>(initialMatch?.boardTheme || loadSelectedTheme());
  /** Choosing a theme also remembers it for the next launch. */
  const setBoardTheme = useCallback((theme: BoardTheme) => {
    setBoardThemeState(theme);
    saveSelectedTheme(theme);
  }, []);
  const [selectedToken, setSelectedToken] = useState<TokenId>(() => {
    try {
      const saved = localStorage.getItem('ludo_pnp_token') as TokenId | null;
      if (saved && ['pin', 'disc', 'hammer', 'top', 'ninja'].includes(saved)) {
        return saved;
      }
    } catch {}
    return 'pin';
  });

  useEffect(() => setSplashOpen(currentScreen === 'SPLASH'), [currentScreen]);

  // Load the lobby pictures behind the splash, so they do not pop in after the page has opened
  useEffect(() => {
    for (const name of ['app_bg.jpg', 'home_board.webp', 'home_gift.webp', 'home_missions.webp', 'home_online.webp', 'home_robot.webp', 'home_snake.webp', 'home_spin.webp']) {
      new Image().src = `/${name}`;
    }
  }, []);

  // Keep localStorage and URL hash perfectly synchronized with active screen
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_SCREEN_STORAGE_KEY, currentScreen);
      const hashName: Record<AppScreen, string> = {
        SPLASH: 'splash',
        HOME: 'home',
        PASS_N_PLAY_SETUP: 'pass-n-play',
        PASS_N_PLAY_CLASSIC_SETUP: 'pass-classic',
        PASS_N_PLAY_TEAM_UP_SETUP: 'pass-team-up',
        SNAKE_PAGE_1: 'snake_page_1',
        SNAKE_PAGE_2: 'snake_page_2',
        SNAKE_GAME: 'snake_game',
        GAME: 'game',
      };
      window.history.replaceState(null, '', `#${hashName[currentScreen]}`);
    } catch {}
  }, [currentScreen]);

  // Synchronize screen state if URL hash changes (browser back/forward button)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('snake_game')) {
        setCurrentScreen('SNAKE_GAME');
      } else if (hash.includes('snake_page_2')) {
        setCurrentScreen('SNAKE_PAGE_2');
      } else if (hash.includes('snake')) {
        setCurrentScreen('SNAKE_PAGE_1');
      } else if (hash.includes('pass-classic') || hash.includes('classic-setup')) {
        setCurrentScreen('PASS_N_PLAY_CLASSIC_SETUP');
      } else if (hash.includes('pass-team') || hash.includes('team-up-setup') || hash.includes('teamup') || hash.includes('team-up')) {
        setCurrentScreen('PASS_N_PLAY_TEAM_UP_SETUP');
      } else if (hash.includes('pass') || hash.includes('setup') || hash.includes('page4') || hash.includes('page-4')) {
        setCurrentScreen('PASS_N_PLAY_SETUP');
      } else if (hash.includes('home') || hash.includes('lobby') || hash.includes('page3') || hash.includes('page-3')) {
        setCurrentScreen('HOME');
      } else if (hash.includes('game') || hash.includes('arena') || hash.includes('play')) {
        setCurrentScreen('GAME');
      } else if (hash.includes('splash') || hash.includes('intro') || hash.includes('page1') || hash.includes('page-1')) {
        setCurrentScreen('SPLASH');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Game Setup & Rules
  const [rules, setRules] = useState<GameRules>(
    initialMatch?.rules || {
      openOnSixOnly: true,
      mustCaptureToEnterHome: false,
      threeSixesForfeit: true,
      bonusOnCapture: true,
      bonusOnHomeReach: true,
      safeZoneMode: 'standard',
      pawnSpeedMs: 250,
      autoMoveSingleLegal: true,
      freezeStarsEnabled: true,
      jumpIconEnabled: true,
      freezeStarCycleMs: 180000,
      jumpIconCycleMs: 180000,
      freezeStarRespawnMinMs: 120000, // 2 min
      freezeStarRespawnMaxMs: 180000, // 3 min
      jumpIconRespawnMinMs: 120000, // 2 min
      jumpIconRespawnMaxMs: 180000, // 3 min
    }
  );

  const [homeUnlockAnimation, setHomeUnlockAnimation] = useState<{
    color: PlayerColor;
    playerName: string;
  } | null>(null);

  const [players, setPlayers] = useState<Player[]>(initialMatch?.players || INITIAL_PLAYERS);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(initialMatch?.activePlayerIndex ?? 0);
  const [diceValue, setDiceValue] = useState<number>(initialMatch?.diceValue ?? 6);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [phase, setPhase] = useState<TurnPhase>(
    initialMatch?.phase === 'ROLLING' ? 'WAITING_ROLL' : initialMatch?.phase || 'WAITING_ROLL'
  );
  const [legalPawnIds, setLegalPawnIds] = useState<number[]>(initialMatch?.legalPawnIds || []);
  const [friendlyKillPawnIds, setFriendlyKillPawnIds] = useState<number[]>(initialMatch?.friendlyKillPawnIds || []);
  const [notification, setNotification] = useState<string | null>(
    initialMatch?.notification || 'Tap glowing dice to roll!'
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Dynamic Board Hazards (Rule 1: 4 Freeze Stars, Rule 2: 4 Jump Icons in 2-3 minute random cycles)
  const initialHazards = useMemo(() => initializeHazardState(initialMatch), [initialMatch]);
  const [freezeStarIndices, setFreezeStarIndices] = useState<number[]>(initialHazards.freezeStarIndices);
  const [jumpIconIndices, setJumpIconIndices] = useState<number[]>(
    initialHazards.jumpIconIndices || (initialHazards.jumpIconIndex !== null && initialHazards.jumpIconIndex !== undefined ? [initialHazards.jumpIconIndex] : [])
  );
  // Red (forward/backward) jump icons: the subset of jumpIconIndices that carry the backward power
  const [dualJumpIndices, setDualJumpIndices] = useState<number[]>(initialHazards.dualJumpIndices ?? []);
  const [freezeStarRespawnTimes, setFreezeStarRespawnTimes] = useState<number[]>(initialHazards.freezeStarRespawnTimes);
  const [jumpIconRespawnTimes, setJumpIconRespawnTimes] = useState<number[]>(
    initialHazards.jumpIconRespawnTimes || (initialHazards.jumpIconRespawnTime !== null && initialHazards.jumpIconRespawnTime !== undefined ? [initialHazards.jumpIconRespawnTime] : [])
  );

  // Keep live refs for timer callbacks to prevent stale closures and unnecessary timer restarts
  const freezeStarIndicesRef = useRef(freezeStarIndices);
  freezeStarIndicesRef.current = freezeStarIndices;
  const jumpIconIndicesRef = useRef(jumpIconIndices);
  jumpIconIndicesRef.current = jumpIconIndices;
  const dualJumpIndicesRef = useRef(dualJumpIndices);
  dualJumpIndicesRef.current = dualJumpIndices;
  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const freezeStarRespawnTimesRef = useRef(freezeStarRespawnTimes);
  freezeStarRespawnTimesRef.current = freezeStarRespawnTimes;
  const jumpIconRespawnTimesRef = useRef(jumpIconRespawnTimes);
  jumpIconRespawnTimesRef.current = jumpIconRespawnTimes;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const playersRef = useRef(players);
  playersRef.current = players;

  // Track wall-clock time for periodic relocation cycles (2-3 min random)
  const lastFreezeRelocationRef = useRef<number>(Date.now());
  const lastJumpRelocationRef = useRef<number>(Date.now());

  // Dice balancing counters of this match (rules in utils/kindDice)
  const diceMemoryRef = useRef(createDiceMemory());
  const resetKindDice = () => {
    diceMemoryRef.current = createDiceMemory();
  };

  // Unified Hazard Tick: checks respawns & wall-clock periodic relocations without turn interruptions
  useEffect(() => {
    if (currentScreen !== 'GAME') return;

    const tick = () => {
      if (phaseRef.current === 'GAME_OVER') return;
      const now = Date.now();

      // 1. Check Respawns (Rule 1 & Rule 2: 2-3 minute random delay for consumed hazards)
      const currentFreezeTimes = freezeStarRespawnTimesRef.current;
      const currentJumpTimes = jumpIconRespawnTimesRef.current;
      const hasReadyFreeze = currentFreezeTimes.some(t => t <= now);
      const isJumpReady = currentJumpTimes.some(t => t <= now);

      // Working copies: every step below sees the positions produced by the previous step,
      // so a Freeze Star and a Jump Icon can never be placed on the same cell in one tick
      // (the refs only refresh after a re-render and would be stale here).
      // Powers can never be placed underneath a token standing on the running track.
      const occupiedCells = getOccupiedTrackIndices(playersRef.current);

      let workFreeze = freezeStarIndicesRef.current;
      let workJump = jumpIconIndicesRef.current;
      let workDual = dualJumpIndicesRef.current;
      let hazardsChanged = false;

      if (hasReadyFreeze || isJumpReady) {
        const result = processHazardRespawns(
          {
            freezeStarIndices: workFreeze,
            jumpIconIndices: workJump,
            dualJumpIndices: workDual,
            jumpIconIndex: workJump[0] ?? null,
            freezeStarRespawnTimes: currentFreezeTimes,
            jumpIconRespawnTimes: currentJumpTimes,
            jumpIconRespawnTime: currentJumpTimes[0] ?? null,
          },
          now,
          occupiedCells,
          getHazardLimits(rulesRef.current)
        );

        workFreeze = result.nextState.freezeStarIndices;
        workJump = result.nextState.jumpIconIndices;
        workDual = result.nextState.dualJumpIndices ?? workDual;
        hazardsChanged = true;
        setFreezeStarRespawnTimes(result.nextState.freezeStarRespawnTimes);
        setJumpIconRespawnTimes(result.nextState.jumpIconRespawnTimes);

        if (result.respawnedFreezeCount > 0 && result.respawnedJump) {
          setNotification('❄️ Freeze Star and ⚡ Jump Icon have reappeared on the track!');
        } else if (result.respawnedFreezeCount > 0) {
          setNotification('❄️ Freeze Star has reappeared on the track!');
        } else if (result.respawnedJump) {
          setNotification('⚡ Jump Icon has reappeared on the track!');
        }
      }

      // 2. Rule 1: Periodic 2-3 minute random relocation cycle for active freeze stars
      const freezeCycleMs = getRandomHazardRespawnDelay(
        rules.freezeStarRespawnMinMs || 120000,
        rules.freezeStarRespawnMaxMs || 180000
      );
      if (now - lastFreezeRelocationRef.current >= freezeCycleMs) {
        lastFreezeRelocationRef.current = now;
        if (workFreeze.length > 0) {
          workFreeze = generateRandomHazardIndices(workFreeze.length, [...workJump, ...occupiedCells]);
          hazardsChanged = true;
          setNotification('❄️ Freeze Stars have relocated to new track positions!');
        }
      }

      // 3. Rule 2: Periodic 2-3 minute random relocation cycle for active jump icons
      const jumpCycleMs = getRandomHazardRespawnDelay(
        rules.jumpIconRespawnMinMs || 120000,
        rules.jumpIconRespawnMaxMs || 180000
      );
      if (now - lastJumpRelocationRef.current >= jumpCycleMs) {
        lastJumpRelocationRef.current = now;
        if (workJump.length > 0) {
          const redJumpCount = workDual.length;
          workJump = generateRandomHazardIndices(workJump.length, [...workFreeze, ...occupiedCells]);
          workDual = workJump.slice(0, redJumpCount); // the relocated icons keep their Red / Yellow split
          hazardsChanged = true;
          setNotification('⚡ Jump Icons have relocated to new track positions!');
        }
      }

      if (hazardsChanged) {
        // Keep the refs in sync immediately so the next tick never reads stale positions
        freezeStarIndicesRef.current = workFreeze;
        jumpIconIndicesRef.current = workJump;
        dualJumpIndicesRef.current = workDual;
        setFreezeStarIndices(workFreeze);
        setJumpIconIndices(workJump);
        setDualJumpIndices(workDual);
      }
    };

    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [currentScreen, rules.freezeStarCycleMs, rules.jumpIconCycleMs]);

  // Modals & Menu
  const [isSetupOpen, setIsSetupOpen] = useState<boolean>(false);
  // Coin balance: earned every 5 owner levels, spent on board themes
  const { coins, addCoins, spendCoins } = useCoins();

  // XP / level rewards: each match gets an id and is rewarded once, however often its game-over shows.
  const awardGuardRef = useRef(createAwardGuard());
  const matchIdRef = useRef<string>('');
  const [levelUp, setLevelUp] = useState<{ level: number; coins: number } | null>(null);
  const newMatchId = () => {
    matchIdRef.current = `match-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  };
  if (!matchIdRef.current) {
    newMatchId();
    // A match restored already finished was rewarded before the app closed.
    if (initialMatch?.phase === 'GAME_OVER') awardGuardRef.current(matchIdRef.current);
  }
  /** Coins of the match that just finished, for the result screen. */
  const [matchReward, setMatchReward] = useState<MatchReward | null>(null);
  const awardMatch = useCallback((seats: MatchSeat[], mode: GameMode | 'SNAKES') => {
    const ownerName = loadAdminProfile().name;
    const reward = rewardMatch(
      { seats, ownerName, snakes: mode === 'SNAKES', vsComputer: isComputerMatch(mode, seats, ownerName) },
      new Date(),
    );
    setMatchReward(reward);
    if (reward) addCoins(reward.matchCoins + reward.streakCoins);
    const result = recordMatch(seats, ownerName);
    if (result.coinsEarned > 0) addCoins(result.coinsEarned);
    if (result.ownerLevelAfter > result.ownerLevelBefore) {
      setLevelUp({ level: result.ownerLevelAfter, coins: result.coinsEarned });
    }
  }, [addCoins]);
  // Daily spin: everything is saved when the wheel starts; a level-up is only shown once it stops.
  const spinLevelUpRef = useRef<{ level: number; coins: number } | null>(null);
  const awardSnakeMatch = useCallback((seats: MatchSeat[]) => awardMatch(seats, 'SNAKES'), [awardMatch]);
  const seatsOf = (list: Player[]): MatchSeat[] =>
    list.map(p => ({ name: p.name, rank: p.rank, exited: !p.isActive, isBot: !!p.isAi }));
  /** Win streak: remembers that a match against the computer is running. */
  const openComputerMatch = (list: Player[], mode: GameMode) => {
    if (isComputerMatch(mode, seatsOf(list), loadAdminProfile().name)) startComputerMatch(new Date());
  };
  /** Daily missions: a token cut or brought home by the phone's owner. */
  const countOwnerAction = (player: Player | undefined, action: 'cut' | 'home') => {
    if (player && ownerSeatOf(seatsOf([player]), loadAdminProfile().name)) countForMissions(action, new Date());
  };
  const awardSpin = useCallback((prize: SpinPrize) => {
    if (prize.kind === 'coins') addCoins(prize.amount);
    else if (prize.kind === 'avatar') unlockAvatar(prize.avatar);
    else {
      const result = addOwnerXp(prize.amount, loadAdminProfile().name);
      if (result.coinsEarned > 0) addCoins(result.coinsEarned);
      if (result.ownerLevelAfter > result.ownerLevelBefore) {
        spinLevelUpRef.current = { level: result.ownerLevelAfter, coins: result.coinsEarned };
      }
    }
  }, [addCoins]);
  const showSpinLevelUp = useCallback(() => {
    if (spinLevelUpRef.current) setLevelUp(spinLevelUpRef.current);
    spinLevelUpRef.current = null;
  }, []);
  const [isGameOverOpen, setIsGameOverOpen] = useState<boolean>(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState<boolean>(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState<boolean>(false);
  const [isExitAppConfirmOpen, setIsExitAppConfirmOpen] = useState<boolean>(false);
  const [isExitPlayerOpen, setIsExitPlayerOpen] = useState<boolean>(false);
  const [winningTeam, setWinningTeam] = useState<number | null>(initialMatch?.winningTeam ?? null);

  // Synchronize active match state to localStorage on every change so browser reload never loses match progress
  useEffect(() => {
    if (currentScreen === 'GAME' && players.length > 0) {
      try {
        const stateToSave: ActiveMatchState = {
          players,
          rules,
          gameMode,
          boardTheme,
          activePlayerIndex,
          diceValue,
          phase: phase === 'ROLLING' ? 'WAITING_ROLL' : phase,
          legalPawnIds,
          friendlyKillPawnIds,
          notification,
          winningTeam,
          freezeStarIndices,
          jumpIconIndex: jumpIconIndices[0] ?? null,
          jumpIconIndices,
          dualJumpIndices,
          freezeStarRespawnTimes,
          jumpIconRespawnTime: jumpIconRespawnTimes[0] ?? null,
          jumpIconRespawnTimes,
        };
        localStorage.setItem(ACTIVE_MATCH_STORAGE_KEY, JSON.stringify(stateToSave));
      } catch {}
    }
  }, [
    currentScreen,
    players,
    rules,
    gameMode,
    boardTheme,
    activePlayerIndex,
    diceValue,
    phase,
    legalPawnIds,
    friendlyKillPawnIds,
    notification,
    winningTeam,
    freezeStarIndices,
    jumpIconIndices,
    dualJumpIndices,
    freezeStarRespawnTimes,
    jumpIconRespawnTimes,
  ]);

  // Active in-flight pawn animation
  const [animatingPawn, setAnimatingPawn] = useState<{
    color: PlayerColor;
    pawnId: number;
    coord: Coordinate;
    isHopping: boolean;
    isRewinding?: boolean;
    isUnlocking?: boolean;
    durationMs?: number;
    rewindPath?: Coordinate[];
  } | null>(null);

  const activePlayer = players[activePlayerIndex];

  // Sync soundEngine state
  const toggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    soundEngine.enabled = newState;
  };

  // Turn announcement sound in Game screen
  useEffect(() => {
    if (currentScreen === 'GAME' && phase === 'WAITING_ROLL' && activePlayer) {
      // In Classic and other non-team modes: if current active player is finished, immediately skip to next eligible player!
      if (gameMode !== 'TEAM_UP' && isPlayerFinished(activePlayer, gameMode)) {
        const nextIdx = getNextPlayerIndex(players, activePlayerIndex, gameMode);
        if (nextIdx !== activePlayerIndex) {
          setActivePlayerIndex(nextIdx);
          setNotification(`${players[nextIdx].name}'s Turn`);
          return;
        }
      }
      soundEngine.playTurnSound();
    }
  }, [activePlayerIndex, phase, currentScreen, gameMode, players, activePlayer]);

  // AI bot auto-play when in VS_COMPUTER mode
  useEffect(() => {
    if (currentScreen !== 'GAME' || !activePlayer || !activePlayer.isAi) return;

    if (phase === 'WAITING_ROLL' && !isRolling) {
      const timer = setTimeout(() => {
        handleRollDice();
      }, 750);
      return () => clearTimeout(timer);
    }

    if (phase === 'SELECTING_PAWN' && legalPawnIds.length > 0) {
      const controllingPlayer = getControllingPlayer(activePlayer, players, gameMode);
      const timer = setTimeout(() => {
        // Expectiminimax bot: bot move -> opponent dice (chance) -> opponent's worst reply (min) -> evaluation.
        const bestPawnId = chooseBotPawn(players, controllingPlayer, legalPawnIds, diceValue, {
          rules,
          freezeStarIndices,
          jumpIconIndices,
          dualJumpIndices,
          gameMode,
        });

        animateAndApplyMove(bestPawnId, diceValue);
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [currentScreen, phase, activePlayer, isRolling, legalPawnIds, diceValue, rules, freezeStarIndices, jumpIconIndices, dualJumpIndices, gameMode, players]);

  // Execute Step-by-Step Parabolic Hopping Animation
  // `sixesInRowAfterRoll` is the active player's consecutive-six count INCLUDING the roll being played.
  // The auto-move path runs from a setTimeout closure that still holds the pre-roll `players` snapshot,
  // so it must pass the fresh count explicitly; otherwise the stale snapshot below would overwrite it
  // (reverting the counter) and allow a forbidden third consecutive six.
  const animateAndApplyMove = async (pawnId: number, roll: number, sixesInRowAfterRoll?: number) => {
    setPhase('ANIMATING_MOVE');
    setLegalPawnIds([]);
    setFriendlyKillPawnIds([]);

    const controllingPlayer = getControllingPlayer(activePlayer, players, gameMode);
    const pawn = controllingPlayer.pawns[pawnId];
    const outcome = calculateMoveOutcome(
      players,
      controllingPlayer,
      pawnId,
      roll,
      rules,
      freezeStarIndices,
      jumpIconIndices,
      dualJumpIndices
    );

    const movingPawn = controllingPlayer.pawns.find(p => p.id === pawnId);
    const isPastEntranceOnTrack = Boolean(movingPawn?.inHomeCorridor === false && outcome.fromStep === 51);
    // A pawn already inside its home corridor (e.g. carried in by a Jump Icon) is no longer subject to the Quick Mode lock
    const isHomeLocked = Boolean(rules.mustCaptureToEnterHome && !controllingPlayer.hasCaptured && movingPawn?.inHomeCorridor !== true);
    const isWrapping = Boolean(
      isHomeLocked ||
      isPastEntranceOnTrack ||
      (movingPawn?.inHomeCorridor === false && outcome.toStep < outcome.fromStep && outcome.fromStep >= 46)
    );
    const willEnterCorridor = Boolean(
      !isHomeLocked &&
      !isPastEntranceOnTrack &&
      outcome.toStep >= 51 &&
      outcome.toStep <= 56
    );
    const stepPath = getStepPath(
      controllingPlayer.color,
      outcome.fromStep,
      outcome.toStep,
      pawnId,
      willEnterCorridor,
      isWrapping
    );

    // Initial starting coordinate with corridor awareness
    const startCoord = getPawnCoordinate(
      controllingPlayer.color,
      outcome.fromStep,
      pawnId,
      movingPawn?.inHomeCorridor
    );
    setAnimatingPawn({
      color: controllingPlayer.color,
      pawnId,
      coord: startCoord,
      isHopping: false,
    });

    // Brief frame pause so browser renders initial position before CSS transition starts
    await new Promise(res => setTimeout(res, 25));

    // Traverse each cell along the trajectory. Leaving the yard is one slow, high "unlock" jump onto the start cell.
    const isUnlockMove = outcome.fromStep === -1;
    for (let i = 0; i < stepPath.length; i++) {
      const targetCoord = stepPath[i];
      const unlocking = isUnlockMove && i === 0;
      const stepMs = unlocking ? getUnlockMs(rules.pawnSpeedMs) : rules.pawnSpeedMs;
      setAnimatingPawn({
        color: controllingPlayer.color,
        pawnId,
        coord: targetCoord,
        isHopping: true,
        isUnlocking: unlocking,
        durationMs: stepMs,
      });

      if (!unlocking) soundEngine.playPawnStep();
      await new Promise(res => setTimeout(res, stepMs));
    }

    // Rule 2: Jump Icon landed on / used -> remove immediately and schedule 2-3 minute random respawn
    if (outcome.usedJumpIconIndex !== null && outcome.usedJumpIconIndex !== undefined) {
      const usedJump = outcome.usedJumpIconIndex;
      setJumpIconIndices(prev => prev.filter(idx => idx !== usedJump));
      setDualJumpIndices(prev => prev.filter(idx => idx !== usedJump));
      const jumpDelay = getRandomHazardRespawnDelay(rules.jumpIconRespawnMinMs, rules.jumpIconRespawnMaxMs);
      setJumpIconRespawnTimes(prev => [...prev, Date.now() + jumpDelay]);
    }

    // Rule 2: Jump Icon triggered! Secondary hop (supports forward & backward pushes)
    if (outcome.jumpSteps && outcome.jumpToStep !== undefined && outcome.jumpToStep !== outcome.toStep) {
      soundEngine.playJumpSound();
      if (outcome.jumpSteps < 0) {
        setNotification(`⚡ Backward Jump! Pushed back ${Math.abs(outcome.jumpSteps)} steps!`);
      } else {
        setNotification(`⚡ Jump Icon triggered! Hopping +${outcome.jumpSteps} steps!`);
      }
      await new Promise(res => setTimeout(res, 160));

      const jumpEnteredCorridor = Boolean(outcome.jumpEnteredCorridor);
      const isJumpWrapping = Boolean(
        !jumpEnteredCorridor &&
        (isHomeLocked || isPastEntranceOnTrack) &&
        outcome.jumpToStep !== undefined &&
        outcome.jumpToStep < outcome.toStep &&
        outcome.jumpSteps !== undefined &&
        outcome.jumpSteps > 0
      );
      const isJumpEnteringCorridor = Boolean(
        (jumpEnteredCorridor || (!isHomeLocked && !isPastEntranceOnTrack)) &&
        outcome.jumpToStep !== undefined &&
        outcome.jumpToStep >= 51 &&
        outcome.jumpToStep <= 56
      );
      // A backward jump must hop back cell by cell. A token that is still circling the track (home locked or
      // already past the column entrance) may cross the 0 <-> 51 seam while going back.
      const isJumpBackward = Boolean(outcome.jumpSteps && outcome.jumpSteps < 0);
      const jumpPath = getStepPath(
        controllingPlayer.color,
        outcome.toStep,
        outcome.jumpToStep,
        pawnId,
        isJumpEnteringCorridor,
        isJumpBackward ? (isHomeLocked || isPastEntranceOnTrack) : isJumpWrapping,
        isJumpBackward
      );
      for (let i = 0; i < jumpPath.length; i++) {
        const targetCoord = jumpPath[i];
        setAnimatingPawn({
          color: controllingPlayer.color,
          pawnId,
          coord: targetCoord,
          isHopping: true,
        });

        soundEngine.playPawnStep();
        await new Promise(res => setTimeout(res, rules.pawnSpeedMs));
      }
    }

    // Settled at destination
    setAnimatingPawn(null);

    // Rule 1: Freeze Star landed on / used -> remove immediately and schedule 2-3 minute random respawn
    if (outcome.usedFreezeStarIndex !== null && outcome.usedFreezeStarIndex !== undefined) {
      const usedStar = outcome.usedFreezeStarIndex;
      setFreezeStarIndices(prev => prev.filter(idx => idx !== usedStar));
      const freezeDelay = getRandomHazardRespawnDelay(rules.freezeStarRespawnMinMs, rules.freezeStarRespawnMaxMs);
      setFreezeStarRespawnTimes(prev => [...prev, Date.now() + freezeDelay]);
    }

    const finalToStep = outcome.jumpToStep !== undefined ? outcome.jumpToStep : outcome.toStep;
    const finalReachedHome = finalToStep === 56;
    const effectiveCaptured = outcome.jumpCapturedPawn || outcome.capturedPawn;

    // Apply attacker/controlling player state change immediately so the moving pawn appears at its destination
    let updatedPlayers = players.map(p => {
      if (p.id === controllingPlayer.id) {
        const currentRanks = players.filter(pl => pl.rank !== null).length;
        const updatedPawns = p.pawns.map(item => {
          if (item.id === pawnId) {
            const isCorridor = Boolean(
              (willEnterCorridor || (outcome.jumpToStep !== undefined && (outcome.jumpEnteredCorridor || (!isHomeLocked && !isPastEntranceOnTrack)) && outcome.jumpToStep >= 51)) &&
              finalToStep >= 51 &&
              finalToStep <= 55
            );
            return {
              ...item,
              step: finalToStep,
              inHomeCorridor: isCorridor,
              isHome: finalReachedHome,
              isFrozen: outcome.landedOnFreezeStar ? true : item.isFrozen,
              frozenTurnsLeft: outcome.landedOnFreezeStar ? 1 : item.frozenTurnsLeft,
            };
          }
          return item;
        });

        const tokensNeeded = gameMode === 'QUICK_MODE' ? 1 : 4;
        const finishedCount = updatedPawns.filter(item => item.isHome || item.step >= 56).length;
        const allFinished = finishedCount >= tokensNeeded;
        // In TEAM_UP, individual players NEVER get rank assigned until team victory!
        const newRank = (gameMode !== 'TEAM_UP' && allFinished && p.rank === null)
          ? currentRanks + 1
          : p.rank;

        return {
          ...p,
          pawns: updatedPawns,
          hasCaptured: p.hasCaptured || effectiveCaptured !== null,
          rank: newRank,
        };
      }
      return p;
    });

    // Preserve the active player's consecutive-six counter (never let a stale snapshot roll it back)
    const preservedSixes = sixesInRowAfterRoll ?? activePlayer.consecutiveSixes;
    updatedPlayers = updatedPlayers.map(p =>
      p.id === activePlayer.id ? { ...p, consecutiveSixes: preservedSixes } : p
    );

    setPlayers(updatedPlayers);

    const movingPlayerState =updatedPlayers.find(p => p.id === controllingPlayer.id);
    const isMovingPlayerFinished = gameMode !== 'TEAM_UP' && !!movingPlayerState && isPlayerFinished(movingPlayerState, gameMode);

    // Play specific landing triggers for attacker
    if (finalReachedHome) countOwnerAction(controllingPlayer, 'home');
    if (outcome.fromStep === -1) {
      soundEngine.playPawnUnlock();
    } else if (outcome.landedOnFreezeStar) {
      soundEngine.playFreezeSound();
      setNotification(`❄️ ${controllingPlayer.name}'s token stepped on a Freeze Star and is FROZEN!`);
    } else if (outcome.landedOnSafeCell) {
      soundEngine.playSafeStarSound();
    } else if (finalReachedHome) {
      soundEngine.playHomeSound();
      if (isMovingPlayerFinished) {
        soundEngine.playCelebrationRocketSound();
        setNotification(`👑 ${controllingPlayer.name} finished Rank ${movingPlayerState?.rank ?? 1}!`);
      } else {
        setNotification(`🏆 Token reached home! Bonus Roll!`);
      }
    }

    // Capture Rewind Animation helper: victim token retraces its path back to the yard, then is reset in state
    const rewindCapturedPawn = async (victim: { playerColor: PlayerColor; pawnId: number; step: number }) => {
      const victimPlayer = players.find(p => p.color === victim.playerColor);
      const victimPawnObj = victimPlayer?.pawns.find(p => p.id === victim.pawnId);
      const victimCoord = getPawnCoordinate(
        victim.playerColor,
        victim.step,
        victim.pawnId,
        victimPawnObj?.inHomeCorridor ?? false
      );

      // Instantly position animatingPawn on the victim token to hide its static board representation
      setAnimatingPawn({
        color: victim.playerColor,
        pawnId: victim.pawnId,
        coord: victimCoord,
        isHopping: false,
        isRewinding: true,
      });

      // Visceral impact pause (120ms)
      await new Promise(res => setTimeout(res, 120));

      // Retrace backwards through every single cell along the perimeter track to start tile (step 0), then into base socket
      const returnPath = getReturnPath(
        victim.playerColor,
        victim.step,
        victim.pawnId,
        victimPawnObj?.inHomeCorridor ?? false
      );
      const rewindStepMs = Math.max(28, Math.min(48, Math.round(900 / Math.max(1, returnPath.length))));
      const rewindTotalMs = rewindStepMs * returnPath.length;

      // One continuous glide through every cell (a restart per cell made the token shake and jump back)
      if (returnPath.length > 0) {
        setAnimatingPawn({
          color: victim.playerColor,
          pawnId: victim.pawnId,
          coord: returnPath[returnPath.length - 1],
          isHopping: false,
          isRewinding: true,
          rewindPath: returnPath,
          durationMs: rewindTotalMs,
        });
      }

      for (let i = 0; i < returnPath.length; i++) {
        soundEngine.playRewindStep(i, returnPath.length);
        await new Promise(res => setTimeout(res, rewindStepMs));
      }

      // Landed safely back into its dedicated yard base socket
      soundEngine.playPawnUnlock();
      await new Promise(res => setTimeout(res, rules.pawnSpeedMs || 250));

      // Reset captured victim pawn in players state
      updatedPlayers = updatedPlayers.map(p => {
        if (p.color === victim.playerColor) {
          return {
            ...p,
            pawns: p.pawns.map(item =>
              item.id === victim.pawnId
                ? { ...item, step: -1, isHome: false, isFrozen: false, frozenTurnsLeft: 0 }
                : item
            ),
          };
        }
        return p;
      });

      setPlayers(updatedPlayers);
      setAnimatingPawn(null);
    };

    // Capture Rewind Animation: Victim token retraces exact path back to base
    if (effectiveCaptured) {
      countOwnerAction(controllingPlayer, 'cut');
      soundEngine.playCaptureSound();
      setNotification(`💥 Captured ${effectiveCaptured.playerColor} token! Bonus Roll!`);

      // Quick Mode Home Column Unlock animation on first capture:
      if (rules.mustCaptureToEnterHome && !controllingPlayer.hasCaptured) {
        soundEngine.playPawnUnlock();
        setHomeUnlockAnimation({
          color: controllingPlayer.color,
          playerName: controllingPlayer.name,
        });
        setTimeout(() => {
          setHomeUnlockAnimation(null);
        }, 2200);
      }

      await rewindCapturedPawn(effectiveCaptured);
    }

    // Pair rule: moving one token off a box it shared with an opponent leaves the other one alone there -> it is killed
    const leftBehind = outcome.leftBehindCapturedPawn;
    if (leftBehind) {
      countOwnerAction(players.find(p => p.color === leftBehind.killerColor), 'cut');
      const killerName = players.find(p => p.color === leftBehind.killerColor)?.name ?? leftBehind.killerColor;
      soundEngine.playCaptureSound();
      setNotification(`💥 ${killerName} killed the ${leftBehind.playerColor} token left alone on the box!`);
      await rewindCapturedPawn(leftBehind);
      updatedPlayers = updatedPlayers.map(p =>
        p.color === leftBehind.killerColor ? { ...p, hasCaptured: true } : p
      );
      setPlayers(updatedPlayers);
    }

    // Check game termination condition
    if (gameMode === 'TEAM_UP') {
      const teamWinner = checkTeamUpWinner(updatedPlayers);
      if (teamWinner) {
        const finalPlayers = updatedPlayers.map(p => {
          if (p.team === teamWinner) {
            return { ...p, rank: 1 };
          }
          return { ...p, rank: 2 };
        });
        setPlayers(finalPlayers);
        setPhase('GAME_OVER');
        setWinningTeam(teamWinner === 'TEAM_A' ? 0 : 1);
        setIsGameOverOpen(true);
        setNotification(`🏆 ${teamWinner === 'TEAM_A' ? 'TEAM A' : 'TEAM B'} WINS THE MATCH!`);
        return;
      }
    } else {
      const activeRemaining = countActiveRemainingPlayers(updatedPlayers, gameMode);
      if (activeRemaining <= 1) {
        const totalActive = updatedPlayers.filter(p => p.isActive).length;
        const finalPlayers = updatedPlayers.map(p => {
          if (p.isActive && p.rank === null) {
            return { ...p, rank: totalActive };
          }
          return p;
        });
        setPlayers(finalPlayers);
        setPhase('GAME_OVER');
        setIsGameOverOpen(true);
        setNotification('🏆 MATCH OVER!');
        return;
      }
    }

    // Determine Turn Progression
    // In Classic and other non-team modes: a finished player CANNOT earn a bonus roll!
    const seatCanEarnBonus = !isMovingPlayerFinished;

    if (outcome.bonusRoll && seatCanEarnBonus) {
      if (outcome.bonusReason === 'ROLL_SIX') {
        setNotification('🎲 Rolled a 6! Extra Turn!');
      }
      setPhase('WAITING_ROLL');
    } else {
      // Turn passes to next player
      // Thaw handling: decrement frozenTurnsLeft for active player's tokens
      const thawedPlayers = updatedPlayers.map(p => {
        if (p.id === activePlayer.id) {
          const thawedPawns = p.pawns.map(pw => {
            if (pw.id === pawnId && outcome.landedOnFreezeStar) {
              return pw; // Just landed this turn, stay frozen for the next round
            }
            if (pw.isFrozen && pw.frozenTurnsLeft !== undefined) {
              const remaining = pw.frozenTurnsLeft - 1;
              if (remaining <= 0) {
                return { ...pw, isFrozen: false, frozenTurnsLeft: 0 };
              }
              return { ...pw, frozenTurnsLeft: remaining };
            }
            return pw;
          });
          return { ...p, pawns: thawedPawns, consecutiveSixes: 0 };
        }
        return p;
      });

      setPlayers(thawedPlayers);

      const nextIdx = getNextPlayerIndex(thawedPlayers, activePlayerIndex, gameMode);
      setActivePlayerIndex(nextIdx);
      setPhase('WAITING_ROLL');
      setNotification(`${thawedPlayers[nextIdx].name}'s Turn`);
    }
  };

  // Handle Dice Roll
  const handleRollDice = async () => {
    if (phase !== 'WAITING_ROLL' || isRolling) return;

    // Safety guard: in non-team modes, finished players must NEVER roll the dice!
    if (gameMode !== 'TEAM_UP' && isPlayerFinished(activePlayer, gameMode)) {
      const nextIdx = getNextPlayerIndex(players, activePlayerIndex, gameMode);
      if (nextIdx !== activePlayerIndex) {
        setActivePlayerIndex(nextIdx);
        setNotification(`${players[nextIdx].name}'s Turn`);
      }
      return;
    }

    // All dice rules (third six blocked, finish / opening / six guarantees) live in utils/kindDice.
    const rollingFor = getControllingPlayer(activePlayer, players, gameMode);
    const roll = rollLudoDie(diceMemoryRef.current, activePlayer, rollingFor, rules, gameMode, appRng);

    setDiceValue(roll);
    setIsRolling(true);
    setPhase('ROLLING');
    setNotification(null);

    // Settle roll after 260ms (snappy authentic dice roll matching Dice3D)
    setTimeout(async () => {
      setIsRolling(false);

      // Check Consecutive 6s Count
      let currentSixes = activePlayer.consecutiveSixes;
      if (roll === 6) {
        currentSixes += 1;
      } else {
        currentSixes = 0;
      }

      // Update consecutiveSixes count
      setPlayers(prev =>
        prev.map(p =>
          p.id === activePlayer.id ? { ...p, consecutiveSixes: currentSixes } : p
        )
      );

      // Requirement 4: In TEAM_UP mode, if activePlayer has completed all tokens, calculate legal moves for teammate!
      const controllingPlayer = getControllingPlayer(activePlayer, players, gameMode);
      const isControllingPartner = controllingPlayer.id !== activePlayer.id;

      // Calculate Legal Movable Pawns
      const legalPawns = getLegalPawns(controllingPlayer, roll, rules);

      if (legalPawns.length === 0) {
        // Requirement 3: 0 legal moves (including when last token is in home row and overshoots)
        // -> NEVER repeat turn, turn passes immediately to the next player!
        soundEngine.playNoMoveSound();
        setNotification(
          roll === 6
            ? 'Rolled a 6, but no legal moves! Passing turn...'
            : isControllingPartner
            ? `${controllingPlayer.name} has no legal moves for roll ${roll}! Passing turn...`
            : 'No legal moves! Passing turn...'
        );

        // Reset consecutiveSixes and thaw decrementing when turn passes with 0 legal moves
        setPlayers(prev =>
          prev.map(p => {
            if (p.id === activePlayer.id) {
              const thawedPawns = p.pawns.map(pw => {
                if (pw.isFrozen && pw.frozenTurnsLeft !== undefined) {
                  const remaining = pw.frozenTurnsLeft - 1;
                  if (remaining <= 0) {
                    return { ...pw, isFrozen: false, frozenTurnsLeft: 0 };
                  }
                  return { ...pw, frozenTurnsLeft: remaining };
                }
                return pw;
              });
              return { ...p, pawns: thawedPawns, consecutiveSixes: 0 };
            }
            return p;
          })
        );

        setTimeout(() => {
          const nextIdx = getNextPlayerIndex(players, activePlayerIndex, gameMode);
          setActivePlayerIndex(nextIdx);
          setPhase('WAITING_ROLL');
          setNotification(`${players[nextIdx].name}'s Turn`);
        }, 450);
        return;
      }

      // Legal moves available!
      if (isControllingPartner) {
        setNotification(`${activePlayer.name} finished! Rolled a ${roll} for partner ${controllingPlayer.name}!`);
      }

      if (legalPawns.length === 1 && rules.autoMoveSingleLegal) {
        // Auto-move single eligible pawn
        setPhase('SELECTING_PAWN');
        setLegalPawnIds([legalPawns[0].id]);
        setNotification(
          isControllingPartner
            ? `Auto-moving partner ${controllingPlayer.name}'s pawn #${legalPawns[0].id + 1}`
            : `Auto-moving pawn #${legalPawns[0].id + 1}`
        );
        setTimeout(() => {
          animateAndApplyMove(legalPawns[0].id, roll, currentSixes);
        }, 180);
      } else {
        // Multiple pawns can move, let the player select
        setLegalPawnIds(legalPawns.map(p => p.id));
        setPhase('SELECTING_PAWN');
        setNotification(
          isControllingPartner
            ? `Select partner ${controllingPlayer.name}'s glowing pawn to move!`
            : 'Select a glowing pawn to move!'
        );
      }
    }, 260);
  };

  // Handle Pawn Click from Board
  const handlePawnClick = (pawnId: number) => {
    if (phase !== 'SELECTING_PAWN' || !legalPawnIds.includes(pawnId)) return;
    animateAndApplyMove(pawnId, diceValue);
  };

  // Fresh hazards for a new match, sized by the match rules (Freeze Stars / Red Jumps / Yellow Jumps)
  const applyFreshHazards = (matchRules: GameRules) => {
    const fresh = generateInitialHazards(getHazardLimits(matchRules));
    setFreezeStarIndices(fresh.freezeStarIndices);
    setJumpIconIndices(fresh.jumpIconIndices);
    setDualJumpIndices(fresh.dualJumpIndices ?? []);
    setFreezeStarRespawnTimes([]);
    setJumpIconRespawnTimes([]);
    return fresh;
  };

  // Theme shop: spend coins through the wallet hook so the header updates, then save ownership.
  const handleBuyTheme = (theme: BoardTheme): 'ok' | 'owned' | 'not-enough' => {
    if (isThemeOwned(theme)) return 'owned';
    if (!spendCoins(THEME_PRICES[theme])) return 'not-enough';
    markThemeOwned(theme);
    return 'ok';
  };

  // Ludo game over: reward XP / coins once per match
  useEffect(() => {
    if (phase !== 'GAME_OVER' || !awardGuardRef.current(matchIdRef.current)) return;
    awardMatch(seatsOf(players), gameMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Handle direct rematch with same players, avatars, colors and rules
  const handleRematch = () => {
    newMatchId();
    try {
      confetti.reset();
    } catch {}
    if (typeof document !== 'undefined') {
      const canvases = document.querySelectorAll('canvas');
      canvases.forEach(c => {
        if (c.style.position === 'fixed' || c.style.pointerEvents === 'none') {
          c.remove();
        }
      });
    }

    const resetPlayers: Player[] = players.map(p => ({
      ...p,
      pawns: createPawns(p.color, rules.oneTokenOut),
      hasCaptured: false,
      consecutiveSixes: 0,
      rank: null,
    }));
    setPlayers(resetPlayers);
    openComputerMatch(resetPlayers, gameMode);
    const firstActiveIdx = resetPlayers.findIndex(p => p.isActive);
    setActivePlayerIndex(firstActiveIdx >= 0 ? firstActiveIdx : 0);
    setDiceValue(6);
    resetKindDice();
    setPhase('WAITING_ROLL');
    setLegalPawnIds([]);
    setFriendlyKillPawnIds([]);
    setAnimatingPawn(null);
    setIsRolling(false);
    applyFreshHazards(rules);
    lastFreezeRelocationRef.current = Date.now();
    lastJumpRelocationRef.current = Date.now();
    setWinningTeam(null);
    setIsGameOverOpen(false);
    setNotification('Rematch Started! Tap dice to roll.');
    try {
      localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
    } catch {}
  };

  // Start Pass & Play match from Page 5A (Classic) or Page 5B (Team Up)
  const handleStartPassNPlayMatch = (
    newPlayers: Player[],
    newRules: GameRules,
    mode: GameMode = 'PASS_N_PLAY'
  ) => {
    newMatchId();
    // The player's saved Custom Rules (Settings screen) win over the setup defaults; Quick Mode keeps its kill lock
    const withCustom = applyCustomRules(newRules, loadCustomRules());
    const effectiveRules: GameRules = {
      ...withCustom,
      mustCaptureToEnterHome: (mode === 'QUICK_MODE' || gameMode === 'QUICK_MODE') ? true : withCustom.mustCaptureToEnterHome,
      pawnSpeedMs: withCustom.pawnSpeedMs || 250,
    };
    setRules(effectiveRules);
    setGameMode(mode);
    setPlayers(newPlayers);
    openComputerMatch(newPlayers, mode);
    const firstActiveIdx = newPlayers.findIndex(p => p.isActive);
    setActivePlayerIndex(firstActiveIdx >= 0 ? firstActiveIdx : 0);
    setDiceValue(6);
    resetKindDice();
    setPhase('WAITING_ROLL');
    setLegalPawnIds([]);
    const freshHazards = applyFreshHazards(effectiveRules);
    lastFreezeRelocationRef.current = Date.now();
    lastJumpRelocationRef.current = Date.now();
    setNotification(
      newRules.oneTokenOut
        ? '1 Token Out Active! Tap glowing dice to roll.'
        : 'Match Started! Tap glowing dice to roll.'
    );
    setIsSetupOpen(false);
    setIsGameOverOpen(false);
    setCurrentScreen('GAME');

    // Auto-save the fresh game
    saveCurrentGame({
      gameMode: mode,
      boardTheme,
      rules: effectiveRules,
      players: newPlayers,
      activePlayerIndex: firstActiveIdx >= 0 ? firstActiveIdx : 0,
      freezeStarIndices: freshHazards.freezeStarIndices,
      jumpIconIndex: freshHazards.jumpIconIndex,
      jumpIconIndices: freshHazards.jumpIconIndices,
      dualJumpIndices: freshHazards.dualJumpIndices,
      freezeStarRespawnTimes: [],
      jumpIconRespawnTime: null,
      jumpIconRespawnTimes: [],
    });
  };

  // Load a Saved Game
  const handleLoadSavedGame = (savedGame: SavedGame) => {
    newMatchId();
    setBoardTheme(savedGame.boardTheme);
    setGameMode(savedGame.gameMode);
    setRules(savedGame.rules);
    setPlayers(savedGame.players);
    openComputerMatch(savedGame.players, savedGame.gameMode);
    setActivePlayerIndex(savedGame.activePlayerIndex);
    setDiceValue(6);
    resetKindDice();
    setPhase('WAITING_ROLL');
    setLegalPawnIds([]);
    const loadedFreeze = savedGame.freezeStarIndices ?? generateRandomHazardIndices(4);
    let loadedJump: number[] = [];
    if (Array.isArray(savedGame.jumpIconIndices) && savedGame.jumpIconIndices.length > 0) {
      loadedJump = savedGame.jumpIconIndices;
    } else if (savedGame.jumpIconIndex !== undefined && savedGame.jumpIconIndex !== null) {
      loadedJump = [savedGame.jumpIconIndex];
    } else {
      loadedJump = generateRandomHazardIndices(4, loadedFreeze);
    }
    // Drop any duplicate / overlapping hazard cells that an older save may contain
    const dedupedFreeze = Array.from(new Set(loadedFreeze));
    const dedupedJump = Array.from(new Set(loadedJump)).filter(idx => !dedupedFreeze.includes(idx));
    setFreezeStarIndices(dedupedFreeze);
    setJumpIconIndices(dedupedJump);
    // Older saves have no Red/Yellow split: their first 2 jump icons were the Red (forward/backward) ones
    setDualJumpIndices(
      Array.isArray(savedGame.dualJumpIndices)
        ? savedGame.dualJumpIndices.filter(idx => dedupedJump.includes(idx))
        : dedupedJump.slice(0, 2)
    );
    setFreezeStarRespawnTimes(savedGame.freezeStarRespawnTimes || []);
    setJumpIconRespawnTimes(savedGame.jumpIconRespawnTimes || (savedGame.jumpIconRespawnTime !== null && savedGame.jumpIconRespawnTime !== undefined ? [savedGame.jumpIconRespawnTime] : []));
    lastFreezeRelocationRef.current = Date.now();
    lastJumpRelocationRef.current = Date.now();
    setNotification(`Resumed: ${savedGame.title}`);
    setIsSetupOpen(false);
    setIsGameOverOpen(false);
    setCurrentScreen('GAME');
  };

  const handleEnterFromSplash = () => {
    try {
      localStorage.setItem(SPLASH_SEEN_STORAGE_KEY, 'true');
    } catch (e) {
      console.warn('Unable to persist splash state:', e);
    }
    setCurrentScreen('HOME');
  };

  /** Leaving a finished/abandoned match: Pass N Play modes return to the mode + token page (page 3); Vs Computer has no such page, so it returns to the lobby. */
  const screenAfterMatch = (): AppScreen => (gameMode === 'VS_COMPUTER' ? 'HOME' : 'PASS_N_PLAY_SETUP');

  const handleConfirmExit = () => {
    soundEngine.playButtonClick();
    leaveComputerMatch(new Date());
    setIsExitConfirmOpen(false);
    setIsGameMenuOpen(false);
    setCurrentScreen(screenAfterMatch());
    try {
      localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
    } catch {}
  };

  const handleCancelExit = () => {
    soundEngine.playButtonClick();
    setIsExitConfirmOpen(false);
  };

  const getNavigationState = useCallback(() => ({
    currentScreen,
    gameMode,
    isGameMenuOpen,
    isExitPlayerOpen,
    isExitMatchConfirmOpen: isExitConfirmOpen,
    isExitAppConfirmOpen,
    isSettingsOpen: isSetupOpen,
    // A last move can still finish just after the player has left the match
    isGameOverOpen: isGameOverOpen && currentScreen === 'GAME'
  }), [currentScreen, gameMode, isGameMenuOpen, isExitPlayerOpen, isExitConfirmOpen, isExitAppConfirmOpen, isSetupOpen, isGameOverOpen]);

  const dispatchBackAction = useCallback((action: BackAction) => {
    switch (action.type) {
      case 'CLOSE_TOP_MODAL':
        if (isSetupOpen) setIsSetupOpen(false);
        else if (isExitPlayerOpen) setIsExitPlayerOpen(false);
        else if (isGameMenuOpen) setIsGameMenuOpen(false);
        break;
      case 'OPEN_EXIT_MATCH_CONFIRM':
        setIsExitConfirmOpen(true);
        break;
      case 'CLOSE_EXIT_MATCH_CONFIRM':
        setIsExitConfirmOpen(false);
        break;
      case 'LEAVE_GAME_OVER':
        setIsGameOverOpen(false);
        setIsExitConfirmOpen(false);
        setCurrentScreen(screenAfterMatch());
        try {
          localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
        } catch {}
        break;
      case 'GO_TO':
        setCurrentScreen(action.screen);
        break;
      case 'OPEN_EXIT_APP_CONFIRM':
        setIsExitAppConfirmOpen(true);
        break;
      case 'CLOSE_EXIT_APP_CONFIRM':
        setIsExitAppConfirmOpen(false);
        break;
    }
  }, [isSetupOpen, isExitPlayerOpen, isGameMenuOpen, screenAfterMatch]);

  const onPauseGame = useCallback(() => {
    // Sound engine already handled in the hook
  }, []);

  const onResumeGame = useCallback((pausedDurationMs: number) => {
    if (lastFreezeRelocationRef.current) lastFreezeRelocationRef.current += pausedDurationMs;
    if (lastJumpRelocationRef.current) lastJumpRelocationRef.current += pausedDurationMs;
    setFreezeStarRespawnTimes(prev => prev.map(t => t + pausedDurationMs));
    setJumpIconRespawnTimes(prev => prev.map(t => t + pausedDurationMs));
  }, []);

  useNativeNavigation(getNavigationState, dispatchBackAction, onPauseGame, onResumeGame);

  // Exit Player: remove one player (and their tokens) from the running match
  const exitablePlayers = getExitablePlayers(players, gameMode);
  const isExitPlayerBusy = isRolling || phase === 'ROLLING' || phase === 'ANIMATING_MOVE' || animatingPawn !== null;

  const handleConfirmExitPlayer = (playerId: string) => {
    if (isExitPlayerBusy) return;
    const result = removePlayerFromMatch(players, playerId, activePlayerIndex, gameMode);
    if (!result) {
      setIsExitPlayerOpen(false);
      return;
    }
    const removed = players.find(p => p.id === playerId);
    soundEngine.playButtonClick();
    setIsExitPlayerOpen(false);
    setPlayers(result.players);
    setLegalPawnIds([]);
    setFriendlyKillPawnIds([]);

    if (result.matchOver) {
      setPhase('GAME_OVER');
      setWinningTeam(result.winningTeam);
      setIsGameOverOpen(true);
      setNotification(`${removed?.name ?? 'Player'} left the match`);
      return;
    }

    if (result.removedWasActive) {
      // The turn passes straight to the next player
      setActivePlayerIndex(result.activePlayerIndex);
      setPhase('WAITING_ROLL');
      setNotification(`${removed?.name ?? 'Player'} left. ${result.players[result.activePlayerIndex].name}'s Turn`);
    } else {
      setNotification(`${removed?.name ?? 'Player'} left the match`);
    }
  };

  const getPlayerByColor = (color: PlayerColor) => players.find(p => p.color === color)!;

  return (
    <MobileFrame>
      <div key={currentScreen} className={`page-stage w-full h-full ${canAnimatePages() ? '' : 'page-enter'}`}>
      {currentScreen === 'SPLASH' ? (
        /* ==================== 0. PAGE 1: SPLASH SCREEN (First Open Only) ==================== */
        <SplashScreen
          onStart={handleEnterFromSplash}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
        />
      ) : currentScreen === 'HOME' ? (
        /* ==================== 1. HOME SCREEN / LOBBY (Page 3 / Image 2) ==================== */
        <HomeScreen
          onStartPassNPlay={() => {
            soundEngine.playButtonClick();
            setCurrentScreen('PASS_N_PLAY_SETUP');
          }}
          onStartSnakesLadders={() => {
            soundEngine.playButtonClick();
            setCurrentScreen('SNAKE_PAGE_1');
          }}
          onStartVsComputer={() => {
            soundEngine.playButtonClick();
            setGameMode('VS_COMPUTER');
            setCurrentScreen('PASS_N_PLAY_CLASSIC_SETUP');
          }}
          onOpenSettings={() => setIsSetupOpen(true)}
          settingsOpen={isSetupOpen}
          onSpinStart={awardSpin}
          onSpinEnd={showSpinLevelUp}
          onCoins={addCoins}
          coins={coins}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
        />
      ) : currentScreen === 'SNAKE_PAGE_1' ? (
        /* ==================== SNAKES & LADDERS: PAGE 1 (theme, token, players, colours) ==================== */
        <SnakePage1Screen
          onBack={() => setCurrentScreen('HOME')}
          onPlay={() => setCurrentScreen('SNAKE_PAGE_2')}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          currentTheme={boardTheme}
          onSelectTheme={(t) => setBoardTheme(t)}
          coins={coins}
          onBuyTheme={handleBuyTheme}
        />
      ) : currentScreen === 'SNAKE_PAGE_2' ? (
        /* ==================== SNAKES & LADDERS: PAGE 2 (board selection) ==================== */
        <SnakePage2Screen
          onBack={() => setCurrentScreen('SNAKE_PAGE_1')}
          onStart={() => {
            soundEngine.playGameStartFanfare();
            setCurrentScreen('SNAKE_GAME');
          }}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
        />
      ) : currentScreen === 'SNAKE_GAME' ? (
        /* ==================== SNAKES & LADDERS: THE GAME ==================== */
        <SnakeGameScreen onExit={() => setCurrentScreen('SNAKE_PAGE_2')} onMatchFinished={awardSnakeMatch} reward={matchReward} holdResults={!!levelUp} />
      ) : currentScreen === 'PASS_N_PLAY_SETUP' ? (
        /* ==================== 2. PAGE 4: PASS & PLAY SETUP (Image Reference) ==================== */
        <PassNPlaySetupScreen
          onBack={() => {
            setCurrentScreen('HOME');
          }}
          onNext={(subMode, token, theme) => {
            setSelectedToken(token);
            setBoardTheme(theme);
            if (subMode === 'CLASSIC') {
              setGameMode('PASS_N_PLAY');
              setCurrentScreen('PASS_N_PLAY_CLASSIC_SETUP');
            } else if (subMode === 'TEAM_UP') {
              setGameMode('TEAM_UP');
              setCurrentScreen('PASS_N_PLAY_TEAM_UP_SETUP');
            } else {
              setGameMode('QUICK_MODE');
              setCurrentScreen('PASS_N_PLAY_CLASSIC_SETUP');
            }
          }}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          currentTheme={boardTheme}
          onSelectTheme={(t) => setBoardTheme(t)}
          coins={coins}
          onBuyTheme={handleBuyTheme}
        />
      ) : currentScreen === 'PASS_N_PLAY_CLASSIC_SETUP' ? (
        /* ==================== 3. PAGE 5A: CLASSIC PLAYER SETUP (Image 1 Reference) ==================== */
        <PassNPlayClassicSetupScreen
          onBack={() => setCurrentScreen(gameMode === 'VS_COMPUTER' ? 'HOME' : 'PASS_N_PLAY_SETUP')}
          onStartGame={(newPlayers, newRules) => handleStartPassNPlayMatch(newPlayers, newRules, gameMode)}
          minBots={gameMode === 'VS_COMPUTER' ? 1 : 0}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          selectedToken={selectedToken}
          boardTheme={boardTheme}
        />
      ) : currentScreen === 'PASS_N_PLAY_TEAM_UP_SETUP' ? (
        /* ==================== 4. PAGE 5B: TEAM UP PLAYER SETUP (Image 2 Reference) ==================== */
        <PassNPlayTeamUpSetupScreen
          onBack={() => setCurrentScreen('PASS_N_PLAY_SETUP')}
          onStartGame={(newPlayers, newRules) => handleStartPassNPlayMatch(newPlayers, newRules, 'TEAM_UP')}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          selectedToken={selectedToken}
          boardTheme={boardTheme}
          onLoadSavedGame={handleLoadSavedGame}
        />
      ) : (
        /* ==================== 2. PASS & PLAY GAME ARENA (Reference Image Board) ==================== */
        <div className="w-full h-full ludo-king-match-bg game-safe text-ui-100 flex flex-col justify-between p-1.5 sm:p-2.5 select-none overflow-y-auto">
          
          {/* Top In-Game Header (not shown in Team Up) */}
          {gameMode !== 'TEAM_UP' && (
            <header className="w-full flex items-center justify-center px-2.5 py-2 rounded-2xl bg-ui-900/80 border border-ui-700/60 shadow-lg backdrop-blur-md">
              <div className="flex items-center gap-2">
                <img src="/ludo_logo.svg" alt="Ludo" className="w-5 h-5 rounded-md shadow drop-shadow-sm" />
                <span className="text-xs sm:text-sm font-black tracking-wide text-ink flex items-center gap-1.5">
                  LUDO
                  {rules.oneTokenOut && (
                    <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 light:text-emerald-800 font-bold border border-emerald-400/30">
                      1 Token Out
                    </span>
                  )}
                </span>
              </div>
            </header>
          )}

          {/* Central Game Arena Matching Reference Image */}
          <main className="w-full flex-1 flex flex-col justify-center my-1 sm:my-1.5">
            
            {/* Top HUDs: Red (Top-Left) & Green (Top-Right) */}
            <div className="grid grid-cols-2 gap-3 mb-1.5 sm:mb-2 px-1">
              <PlayerHUD
                player={getPlayerByColor('RED')}
                isActiveTurn={activePlayer.color === 'RED'}
                phase={phase}
                diceValue={diceValue}
                isRolling={isRolling}
                onRollDice={handleRollDice}
                position="top-left"
              />
              <PlayerHUD
                player={getPlayerByColor('GREEN')}
                isActiveTurn={activePlayer.color === 'GREEN'}
                phase={phase}
                diceValue={diceValue}
                isRolling={isRolling}
                onRollDice={handleRollDice}
                position="top-right"
              />
            </div>

            {/* Central Ludo Board (with player's selected colors) */}
            <LudoBoard
              players={players}
              activePlayer={activePlayer}
              phase={phase}
              legalPawnIds={legalPawnIds}
              friendlyKillPawnIds={friendlyKillPawnIds}
              animatingPawn={animatingPawn}
              onPawnClick={handlePawnClick}
              theme={boardTheme}
              freezeStarIndices={freezeStarIndices}
              jumpIconIndex={jumpIconIndices.length > 0 ? jumpIconIndices[0] : null}
              jumpIconIndices={jumpIconIndices}
              dualJumpIndices={dualJumpIndices}
              movablePlayerId={getControllingPlayer(activePlayer, players, gameMode).id}
              selectedTokenId={selectedToken}
              pawnSpeedMs={rules.pawnSpeedMs}
              rules={rules}
              unlockedPlayerColor={homeUnlockAnimation?.color ?? null}
            />

            {/* Bottom HUDs: Blue (Bottom-Left) & Yellow (Bottom-Right) */}
            <div className="grid grid-cols-2 gap-3 mt-1.5 sm:mt-2 px-1">
              <PlayerHUD
                player={getPlayerByColor('BLUE')}
                isActiveTurn={activePlayer.color === 'BLUE'}
                phase={phase}
                diceValue={diceValue}
                isRolling={isRolling}
                onRollDice={handleRollDice}
                position="bottom-left"
              />
              <PlayerHUD
                player={getPlayerByColor('YELLOW')}
                isActiveTurn={activePlayer.color === 'YELLOW'}
                phase={phase}
                diceValue={diceValue}
                isRolling={isRolling}
                onRollDice={handleRollDice}
                position="bottom-right"
              />
            </div>

          </main>

          {/* Glassmorphic Mode Badge with 3-Dot Menu on Left */}
          <footer className="w-full relative flex items-center justify-center py-1.5 px-2.5 mt-auto min-h-[44px]">
            {/* 3-Dot Button on Left Side of Bottom */}
            <div className="absolute left-2.5 bottom-1 z-30">
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  setIsGameMenuOpen(prev => !prev);
                }}
                className={`p-2 rounded-xl transition-all shadow-md flex items-center justify-center cursor-pointer border ${
                  isGameMenuOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300 ring-2 ring-amber-400/50'
                    : 'bg-ui-900/90 text-ui-300 hover:text-ink hover:bg-ui-800 border-ui-700/80 backdrop-blur-md'
                }`}
                title="Options"
                aria-label="Game Menu"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {/* 3-Dot Dropdown Menu */}
              {isGameMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsGameMenuOpen(false)}
                  />
                  <div className="absolute bottom-full left-0 mb-2 w-40 rounded-2xl bg-ui-900/95 border border-ui-700/90 shadow-2xl backdrop-blur-xl p-1.5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
                    {gameMode !== 'VS_COMPUTER' && exitablePlayers.length > 1 && phase !== 'GAME_OVER' && (
                      <button
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setIsGameMenuOpen(false);
                          setIsExitPlayerOpen(true);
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
                        setIsGameMenuOpen(false);
                        setIsExitConfirmOpen(true);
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

            {/* Center Bottom Glassmorphic Mode Badge (Replacing dots indicator) */}
            <div className="flex items-center justify-center pointer-events-none select-none">
              <div className="px-4 py-1.5 rounded-full bg-ui-900/60 backdrop-blur-md border border-ink/20 shadow-[0_4px_20px_rgba(0,0,0,0.45)] flex items-center justify-center">
                <span className="text-xs font-black tracking-widest uppercase text-amber-300 light:text-amber-800 drop-shadow-sm">
                  {gameMode === 'PASS_N_PLAY'
                    ? 'Classic'
                    : gameMode === 'TEAM_UP'
                    ? 'Team Up'
                    : gameMode === 'QUICK_MODE'
                    ? 'Quick'
                    : 'Vs Computer'}
                </span>
              </div>
            </div>
          </footer>

        </div>
      )}
      </div>

      {/* Setup / Custom Rules Modal (Available from both Home & Game screens) */}
      <SetupModal
        isOpen={isSetupOpen}
        onClose={() => setIsSetupOpen(false)}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
      />

      <LevelUpModal open={!!levelUp} level={levelUp?.level ?? 1} coins={levelUp?.coins ?? 0} onClose={() => setLevelUp(null)} />

      {/* Game Over Celebration Modal */}
      <GameOverModal
        isOpen={isGameOverOpen && currentScreen === 'GAME' && !levelUp}
        players={players}
        gameMode={gameMode}
        winningTeam={winningTeam}
        reward={matchReward}
        onRestart={handleRematch}
        onHome={() => {
          setIsGameOverOpen(false);
          setCurrentScreen(screenAfterMatch());
          try {
            localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
          } catch {}
        }}
      />

      {/* Quick Mode Home Column Unlocked Pop Animation */}
      {homeUnlockAnimation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none animate-in fade-in zoom-in duration-300">
          <div className="relative flex flex-col items-center gap-2 p-5 rounded-3xl bg-ui-900/95 border-2 border-amber-400/90 shadow-2xl backdrop-blur-xl max-w-xs text-center animate-bounce">
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/40">
              <Unlock className="w-8 h-8 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="text-sm font-black text-amber-300 light:text-amber-800 tracking-wider uppercase">
              Home Column Unlocked!
            </div>
            <div className="text-xs font-bold text-ink leading-snug">
              {homeUnlockAnimation.playerName} killed a token!<br />
              Tokens can now enter the home column!
            </div>
          </div>
        </div>
      )}

      {/* Exit Player flow: select player -> confirm / back */}
      <ExitPlayerModal
        isOpen={isExitPlayerOpen && currentScreen === 'GAME'}
        players={exitablePlayers}
        isBusy={isExitPlayerBusy}
        endsMatchIfRemoved={(id) => removePlayerFromMatch(players, id, activePlayerIndex, gameMode)?.matchOver ?? false}
        onConfirm={handleConfirmExitPlayer}
        onClose={() => {
          soundEngine.playButtonClick();
          setIsExitPlayerOpen(false);
        }}
      />

      {/* Exit Confirmation Dialog (Simple theme matching game) */}
      {isExitConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-ui-900 border border-ui-700/80 rounded-2xl shadow-2xl p-5 text-center relative overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Subtle glow effect */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

            <h3 className="text-base font-bold text-ink mb-5 relative z-10">
              Do you want to exit?
            </h3>

            <div className="flex items-center gap-3 relative z-10">
              <button
                onClick={handleCancelExit}
                className="flex-1 py-2 px-3 rounded-xl bg-ui-800 hover:bg-ui-700 active:bg-ui-600 text-ui-200 font-bold text-sm border border-ui-700 transition cursor-pointer"
              >
                No
              </button>
              <button
                onClick={handleConfirmExit}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit App Confirmation Dialog */}
      {isExitAppConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-ui-900 border border-ui-700/80 rounded-2xl shadow-2xl p-5 text-center relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

            <h3 className="text-base font-bold text-ink mb-5 relative z-10">
              Do you want to exit the game?
            </h3>

            <div className="flex items-center gap-3 relative z-10">
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  setIsExitAppConfirmOpen(false);
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-ui-800 hover:bg-ui-700 active:bg-ui-600 text-ui-200 font-bold text-sm border border-ui-700 transition cursor-pointer"
              >
                No
              </button>
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  CapacitorApp.exitApp();
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </MobileFrame>
  );
};

export default App;
