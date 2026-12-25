import { unstable_cache } from 'next/cache';
import { supabaseAdmin } from './supabase';

export interface PlayerHistoryRow {
  rating: number;
  created_at: string;
  rank: number;
  region: string;
}

// Throws on error so that a failed query is never cached as "no history"
const queryHistory = unstable_cache(
  async (accountId: string, region?: string | null): Promise<PlayerHistoryRow[]> => {
    let query = supabaseAdmin
      .from('leaderboard_history')
      .select('rating, created_at, rank, region')
      .eq('accountId', accountId);

    if (region) query = query.eq('region', region);

    // Newest 500 first, then flipped to chronological order for the chart
    const { data, error } = await query.order('created_at', { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return (data || []).reverse();
  },
  ['player-history'],
  { revalidate: 7200, tags: ['player-history'] } // the sync runs every 2 hours
);

export async function getPlayerHistory(accountId: string, region?: string | null): Promise<PlayerHistoryRow[]> {
  try {
    return await queryHistory(accountId, region);
  } catch (err) {
    console.error('[PlayerHistory] Fetch error:', err);
    return [];
  }
}
