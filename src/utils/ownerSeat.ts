import { loadAdminProfile } from './customSettings';

/** Seat P1 is the phone's owner: an untouched default ("Player 1") or blank name becomes the profile name. */
export function firstSeatName(saved: string | undefined): string {
  const trimmed = saved?.trim() ?? '';
  return !trimmed || trimmed === 'Player 1' ? loadAdminProfile().name : saved!;
}
