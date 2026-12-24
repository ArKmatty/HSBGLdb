import { unstable_cache } from 'next/cache';
import { supabaseAdmin } from './supabase';

export interface CurrentPlayer {
  accountId: string;
  rating: number;
  rank: number;
  rating_24h: number;
  delta_24h: number;
}

const COLUMNS = 'accountId, rating, rank, rating_24h, delta_24h';
const dayAgo = () => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

// Players of the last sync. A region stays under Supabase's 1000-row response limit (500 per sync).
const inTop = (region: string) =>
  supabaseAdmin.from('players').select(COLUMNS).eq('region', region).eq('in_top', true).gte('updated_at', dayAgo());

export async function getCurrentPlayers(region: string): Promise<CurrentPlayer[]> {
  const { data, error } = await inTop(region).order('rating', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

/** Top 5 gainers and losers of the past 24 hours. */
export const getMoversAndFallers = unstable_cache(
  async (region: string = 'EU') => {
    const [up, down] = await Promise.all([
      inTop(region).gt('delta_24h', 0).order('delta_24h', { ascending: false }).limit(5),
      inTop(region).lt('delta_24h', 0).order('delta_24h', { ascending: true }).limit(5),
    ]);
    if (up.error || down.error) {
      console.error('[Movers] Error for', region, up.error?.message || down.error?.message);
    }
    const toPlayer = (p: CurrentPlayer) => ({ accountid: p.accountId, diff: p.delta_24h, rating: p.rating });
    return { movers: (up.data || []).map(toPlayer), fallers: (down.data || []).map(toPlayer) };
  },
  ['movers-fallers-combined-cache'],
  { revalidate: 600, tags: ['movers', 'fallers'] }
);
