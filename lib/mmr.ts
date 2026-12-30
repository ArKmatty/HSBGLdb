/** Positions whose rating the /mmr page shows */
export const MMR_RANKS = [1, 10, 50, 100, 200, 500] as const;

/**
 * Rating of each position and the newest sync, from the ranked players of one region.
 * A name used twice is stored once, so ranks have gaps: the next rank down stands in.
 */
export function mmrThresholds(players: ReadonlyArray<{ rank: number; rating: number; updated_at: string }>) {
  const byRank = [...players].sort((a, b) => a.rank - b.rank);
  return {
    values: MMR_RANKS.map(rank => byRank.find(p => p.rank >= rank)?.rating ?? null),
    updatedAt: players.reduce<string | null>((max, p) => (!max || p.updated_at > max ? p.updated_at : max), null),
  };
}
