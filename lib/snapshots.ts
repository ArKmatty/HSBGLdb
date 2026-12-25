import { supabaseAdmin } from './supabase';

export interface CurrentPlayer {
  accountId: string;
  rating: number;
  rank: number;
  rating_24h: number;
  delta_24h: number;
  updated_at: string;
}

const COLUMNS = 'accountId, rating, rank, rating_24h, delta_24h, updated_at';
const dayAgo = () => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

// Players of the last sync. A region stays under Supabase's 1000-row response limit (500 per sync).
const inTop = (region: string) =>
  supabaseAdmin.from('players').select(COLUMNS).eq('region', region).eq('in_top', true).gte('updated_at', dayAgo());

export async function getCurrentPlayers(region: string): Promise<CurrentPlayer[]> {
  const { data, error } = await inTop(region).order('rating', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}
