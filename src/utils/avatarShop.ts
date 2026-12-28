/**
 * Profile avatars that have to be won (daily spin). Nothing is locked today: to lock one,
 * add its emoji from PROFILE_AVATARS to LOCKED_AVATARS. It then shows a lock in Settings
 * and can be won on the wheel.
 */
import { loadAdminProfile, PROFILE_AVATARS } from './customSettings';

export const LOCKED_AVATARS: readonly string[] = [];
export const OWNED_AVATARS_STORAGE_KEY = 'ludo_owned_avatars';

function loadOwned(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(OWNED_AVATARS_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function unlockAvatar(avatar: string): void {
  try {
    localStorage.setItem(OWNED_AVATARS_STORAGE_KEY, JSON.stringify([...new Set([...loadOwned(), avatar])]));
  } catch {}
}

/** Avatars the player still has to win. One that was already in use when it got locked stays theirs. */
export function lockedAvatars(locked: readonly string[] = LOCKED_AVATARS): string[] {
  if (locked.length === 0) return [];
  const inUse = loadAdminProfile().avatar;
  let owned = loadOwned();
  if (locked.includes(inUse) && !owned.includes(inUse)) {
    unlockAvatar(inUse);
    owned = [...owned, inUse];
  }
  return locked.filter(a => !owned.includes(a));
}

export function unlockedAvatars(locked: readonly string[] = LOCKED_AVATARS): string[] {
  const closed = lockedAvatars(locked);
  return PROFILE_AVATARS.filter(a => !closed.includes(a));
}
