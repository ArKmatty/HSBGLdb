import { unstable_cache } from 'next/cache';
import { supabaseAdmin } from './supabase';

export interface SnapshotRow {
  accountId: string;
  rating: number;
  rank: number;
}

/**
 * Rows of one sync run: the first or the last of the past 24 hours.
 * A sync writes all its rows with the same created_at, at most 500 per region,
 * so one run stays under Supabase's 1000-row response limit.
 */
export async function getSyncSnapshot(region: string, which: 'first' | 'last'): Promise<SnapshotRow[]> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const edge = await supabaseAdmin
    .from('leaderboard_history')
    .select('created_at')
    .eq('region', region)
    .gte('created_at', since)
    .order('created_at', { ascending: which === 'first' })
    .limit(1);
  if (edge.error) throw new Error(edge.error.message);
  if (!edge.data?.length) return [];

  const { data, error } = await supabaseAdmin
    .from('leaderboard_history')
    .select('accountId, rating, rank')
    .eq('region', region)
    .eq('created_at', edge.data[0].created_at);
  if (error) throw new Error(error.message);
  return data || [];
}

/** Top 5 gainers and losers between the first and last sync of the past 24 hours. */
export const getMoversAndFallers = unstable_cache(
  async (region: string = 'EU') => {
    try {
      const [first, last] = await Promise.all([
        getSyncSnapshot(region, 'first'),
        getSyncSnapshot(region, 'last'),
      ]);
      const before = new Map(first.map(r => [r.accountId, r.rating]));
      const players = last.flatMap(r => {
        const start = before.get(r.accountId);
        return start === undefined ? [] : [{ accountid: r.accountId, diff: r.rating - start, rating: r.rating }];
      });
      return {
        movers: players.filter(p => p.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, 5),
        fallers: players.filter(p => p.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, 5),
      };
    } catch (error) {
      console.error('[Movers] Error for', region, error);
      return { movers: [], fallers: [] };
    }
  },
  ['movers-fallers-combined-cache'],
  { revalidate: 600, tags: ['movers', 'fallers'] }
);
