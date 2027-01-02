import { supabaseAdmin } from './supabase';

export interface MmrDay {
  region: string;
  day: string; // YYYY-MM-DD
  season: number;
  ratings: number[]; // same order as MMR_RANKS
}

/**
 * Newest first, under Supabase's 1000-row response limit (8 months of 4 regions).
 * Throws on error, so the last good page stays up.
 */
export async function getMmrDaily(): Promise<MmrDay[]> {
  const { data, error } = await supabaseAdmin
    .from('mmr_daily')
    .select('region, day, season, ratings')
    .order('day', { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return data ?? [];
}
