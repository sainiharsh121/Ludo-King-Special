/** Returns a function that says true only the first time it sees a match id. */
export function createAwardGuard(): (matchId: string) => boolean {
  const seen = new Set<string>();
  return (matchId: string) => {
    if (seen.has(matchId)) return false;
    seen.add(matchId);
    return true;
  };
}
