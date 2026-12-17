import { unstable_cache } from 'next/cache';
import { supabaseAdmin } from './supabase';

export interface PlayerHistoryRow {
  rating: number;
  created_at: string;
  rank: number;
  region: string;
}

/**
 * Cached player history lookup. Keeps the player ISR page cheap when it
 * regenerates, since the Supabase query no longer runs on every render.
 */
export const getPlayerHistory = unstable_cache(
  async (accountId: string, region?: string | null): Promise<PlayerHistoryRow[]> => {
    try {
      let query = supabaseAdmin
        .from('leaderboard_history')
        .select('rating, created_at, rank, region')
        .eq('accountId', accountId);

      if (region) {
        query = query.eq('region', region);
      }

      query = query.order('created_at', { ascending: true }).limit(500);
      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('[PlayerPage] History fetch error:', err);
      return [];
    }
  },
  ['player-history'],
  { revalidate: 300, tags: ['player-history'] }
);
