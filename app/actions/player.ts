"use server";
import { supabaseAdmin } from '@/lib/supabase';
import { findPlayer } from '@/lib/blizzard';
import { getPlayerHistory as readHistory } from '@/lib/playerHistory';
import { createRateLimiter } from '@/lib/rateLimit';

type SearchPlayer = { accountId: string; rating: number };
type SearchPlayersResult =
  | { success: true; players: SearchPlayer[] }
  | { success: false; error: string };

const allowSearch = createRateLimiter(30, 60_000);

/** Player rating history, newest 500 snapshots in chronological order. */
export async function getPlayerHistory(name: string, region?: string) {
  try {
    return { success: true, history: await readHistory(name, region) };
  } catch (error) {
    console.error('[PlayerHistory] Fetch error:', error);
    return { success: false, history: [] };
  }
}

/**
 * Search players by partial name match.
 * Returns distinct accountIds with their latest rating that contain the query string (case-insensitive).
 * @param query - The search query (minimum 3 characters)
 * @returns Array of objects with accountId and rating (max 10 results)
 */
export async function searchPlayers(query: string): Promise<SearchPlayersResult> {
  if (!query || query.length < 3) return { success: true, players: [] };
  
  const allowed = await allowSearch();
  if (!allowed) {
    return { success: false, error: "Too many search requests. Please wait a moment." };
  }

  try {
    // The players table holds a few thousand rows, so a plain ILIKE is enough
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('accountId, rating')
      .ilike('accountId', `%${query}%`)
      .order('rating', { ascending: false })
      .limit(20);

    if (error) {
      console.error("[SearchPlayers] Supabase error:", error.message);
      return { success: false, error: "Search failed" };
    }

    // The same name can exist in more than one region: keep the highest rating
    const seen = new Map<string, SearchPlayer>();
    for (const d of data || []) {
      const key = d.accountId.toLowerCase();
      if (!seen.has(key)) seen.set(key, { accountId: d.accountId, rating: d.rating });
    }
    const results = Array.from(seen.values()).slice(0, 10);

    return { success: true, players: results };
  } catch (e) {
    console.error("[SearchPlayers] Unexpected error:", e);
    return { success: false, error: "Search failed" };
  }
}

/**
 * A player by name in any capitalisation: stored spelling and region, or null when never seen.
 * Read-only: history is written by the scheduled sync alone.
 * @param name - The player's account ID (battle tag)
 */
export async function lookupPlayer(name: string) {
  try {
    const player = await findPlayer(name);
    return { success: true, player: player && { name: player.accountid, region: player.region } };
  } catch (error) {
    console.error('[LookupPlayer] Failed:', error);
    return { success: false, error: 'Player data unavailable' };
  }
}

export interface WatchedStats {
  name: string;
  rating: number;
  delta: number | null;
  region: string;
}

/** Last-sync rating, 24h change and region of the watched players that are still in a top 500. */
export async function getWatchlistStats(names: string[]): Promise<{ success: boolean; data?: WatchedStats[]; error?: string }> {
  const valid = Array.isArray(names) ? names.filter(n => typeof n === 'string' && n.length <= 64).slice(0, 50) : [];
  if (!valid.length) return { success: true, data: [] };

  try {
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('accountId, rating, rating_24h, region')
      .in('accountId', valid)
      .eq('in_top', true)
      .or(`region.eq.CN,updated_at.gte."${new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()}"`)
      .order('rating', { ascending: false });
    if (error) throw new Error(error.message);

    // Highest rating first, so the first row of a name wins across regions
    const best = new Map<string, WatchedStats>();
    for (const p of data || []) {
      if (!best.has(p.accountId)) {
        best.set(p.accountId, { name: p.accountId, rating: p.rating, delta: p.rating_24h == null ? null : p.rating - p.rating_24h, region: p.region });
      }
    }
    return { success: true, data: Array.from(best.values()) };
  } catch (error) {
    console.error('[Watchlist] Stats query failed:', error);
    return { success: false, error: 'Stats unavailable' };
  }
}
