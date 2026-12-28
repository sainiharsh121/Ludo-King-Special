import { flushSync } from 'react-dom';
import { AppScreen } from '../types/ludo';

/** How deep each page sits below the splash; going deeper slides forward, going up slides back. */
const DEPTH: Record<AppScreen, number> = {
  SPLASH: 0,
  HOME: 1,
  PASS_N_PLAY_SETUP: 2,
  SNAKE_PAGE_1: 2,
  PASS_N_PLAY_CLASSIC_SETUP: 3,
  PASS_N_PLAY_TEAM_UP_SETUP: 3,
  SNAKE_PAGE_2: 3,
  SNAKE_GAME: 4,
  GAME: 4,
};

export const pageDirection = (from: AppScreen, to: AppScreen): 'forward' | 'back' =>
  DEPTH[to] >= DEPTH[from] ? 'forward' : 'back';

/** WebViews older than 111 have no View Transitions; there the new page just fades in (.page-enter). */
export const canAnimatePages = (): boolean =>
  typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

/**
 * Changes the page with a short slide + fade. The phone animates two pictures of the pages (on the GPU),
 * so nothing is laid out again while it moves. `update` always runs, animated or not.
 */
export function runPageTransition(from: AppScreen, to: AppScreen, update: () => void): void {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (still || !canAnimatePages() || document.visibilityState !== 'visible') {
    update();
    return;
  }
  document.documentElement.dataset.nav = pageDirection(from, to);
  const transition = document.startViewTransition(() => flushSync(update));
  // Rejected when a quicker second page change skips this one; the page itself has still changed
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}
