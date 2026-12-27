import { DEFAULT_ADMIN_PROFILE, loadAdminProfile } from './customSettings';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Seat P1 is the phone's owner. A blank name, the untouched "Player 1", or the default
 * profile name "Admin" becomes the current profile name, so renaming the profile carries over.
 */
export function firstSeatName(saved: string | undefined): string {
  const trimmed = saved?.trim() ?? '';
  const untouched = !trimmed || trimmed === 'Player 1' || same(trimmed, DEFAULT_ADMIN_PROFILE.name);
  return untouched ? loadAdminProfile().name : saved!;
}

/** What to store for seat 1: blank when it just shows the profile name, so a later rename follows. */
export function seatNameForSave(name: string): string {
  return same(name, loadAdminProfile().name) ? '' : name;
}
