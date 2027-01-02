/** Same positions and rule as lib/mmr.ts (a test keeps them equal). */
export const MMR_RANKS = [1, 10, 50, 100, 200, 500];

/** Rating of each position; where a rank is missing, the next one down stands in. */
export function thresholds(rows) {
  const byRank = [...rows].sort((a, b) => a.rank - b.rank);
  return MMR_RANKS.map((rank) => byRank.find((p) => p.rank >= rank)?.rating ?? null);
}
