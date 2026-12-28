import { App, AppState } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';
import { AppScreen, GameMode } from '../types/ludo';
import { soundEngine } from './soundEngine';

export type BackAction =
  | { type: 'CLOSE_TOP_MODAL' }
  | { type: 'OPEN_EXIT_MATCH_CONFIRM' }
  | { type: 'CLOSE_EXIT_MATCH_CONFIRM' }
  | { type: 'LEAVE_GAME_OVER' }
  | { type: 'GO_TO'; screen: AppScreen }
  | { type: 'OPEN_EXIT_APP_CONFIRM' }
  | { type: 'CLOSE_EXIT_APP_CONFIRM' };

interface NavigationState {
  currentScreen: AppScreen;
  gameMode: GameMode;
  isGameMenuOpen: boolean;
  isExitPlayerOpen: boolean;
  isExitMatchConfirmOpen: boolean;
  isExitAppConfirmOpen: boolean;
  isSettingsOpen: boolean;
  isGameOverOpen: boolean;
}

export function resolveBackAction(state: NavigationState): BackAction | null {
  if (state.isGameMenuOpen || state.isExitPlayerOpen || state.isSettingsOpen) {
    // These app-level popups should be closed (we simplify to CLOSE_TOP_MODAL, and App.tsx will handle it)
    return { type: 'CLOSE_TOP_MODAL' };
  }

  if (state.isGameOverOpen) {
    return { type: 'LEAVE_GAME_OVER' };
  }

  switch (state.currentScreen) {
    case 'GAME':
      if (state.isExitMatchConfirmOpen) {
        return { type: 'CLOSE_EXIT_MATCH_CONFIRM' };
      }
      return { type: 'OPEN_EXIT_MATCH_CONFIRM' };

    case 'PASS_N_PLAY_CLASSIC_SETUP':
      return { type: 'GO_TO', screen: state.gameMode === 'VS_COMPUTER' ? 'HOME' : 'PASS_N_PLAY_SETUP' };

    case 'PASS_N_PLAY_TEAM_UP_SETUP':
      return { type: 'GO_TO', screen: 'PASS_N_PLAY_SETUP' };

    case 'PASS_N_PLAY_SETUP':
      return { type: 'GO_TO', screen: 'HOME' };

    case 'SNAKE_PAGE_1':
      return { type: 'GO_TO', screen: 'HOME' };

    case 'SNAKE_PAGE_2':
      return { type: 'GO_TO', screen: 'SNAKE_PAGE_1' };

    case 'SNAKE_GAME':
      // The game screen registers its own back handler (opens its Exit dialog); this is only a fallback.
      return { type: 'GO_TO', screen: 'SNAKE_PAGE_2' };

    case 'SPLASH':
    case 'HOME':
      if (state.isExitAppConfirmOpen) {
        return { type: 'CLOSE_EXIT_APP_CONFIRM' };
      }
      return { type: 'OPEN_EXIT_APP_CONFIRM' };

    default:
      return null;
  }
}

type CleanupFn = () => void;
const backHandlers: CleanupFn[] = [];

/**
 * Registers a pop-up / modal to handle the back button (LIFO order).
 * If the pop-up is open, the back button will close it instead of normal navigation.
 */
export function useBackHandler(isOpen: boolean, onClose: () => void) {
  // Kept in a ref so a re-render never moves this pop-up above one that opened later.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const handler = () => {
      onCloseRef.current();
    };

    backHandlers.push(handler);

    return () => {
      const index = backHandlers.indexOf(handler);
      if (index !== -1) {
        backHandlers.splice(index, 1);
      }
    };
  }, [isOpen]);
}

/**
 * Main hook for app-level back and background/foreground handling.
 */
export function useNativeNavigation(
  getState: () => NavigationState,
  dispatchAction: (action: BackAction) => void,
  onPauseGame: () => void,
  onResumeGame: (pausedDurationMs: number) => void
) {
  const pauseTimeRef = useRef<number | null>(null);
  // The listeners are added once and read the newest callbacks here. Adding them again on every render would
  // cost a native call per dice roll and leave short gaps in which Back does nothing.
  const latest = useRef({ getState, dispatchAction, onPauseGame, onResumeGame });
  useEffect(() => {
    latest.current = { getState, dispatchAction, onPauseGame, onResumeGame };
  });

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const backListener = App.addListener('backButton', () => {
      if (backHandlers.length > 0) {
        const topHandler = backHandlers[backHandlers.length - 1];
        topHandler();
        return;
      }

      const action = resolveBackAction(latest.current.getState());
      if (action) {
        latest.current.dispatchAction(action);
      }
    });

    const stateListener = App.addListener('appStateChange', (state: AppState) => {
      const onBoard = latest.current.getState().currentScreen === 'GAME';

      if (!state.isActive) {
        // Every screen goes quiet: the spin wheel and Snakes & Ladders play sounds too
        soundEngine.suspendAudio();
        if (onBoard) {
          pauseTimeRef.current = Date.now();
          latest.current.onPauseGame();
        }
      } else {
        soundEngine.resumeAudio();
        const pausedAt = pauseTimeRef.current;
        pauseTimeRef.current = null;
        if (onBoard && pausedAt !== null) latest.current.onResumeGame(Date.now() - pausedAt);
      }
    });

    return () => {
      backListener.then(l => l.remove());
      stateListener.then(l => l.remove());
    };
  }, []);
}
