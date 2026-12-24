"use server";
import { supabaseAdmin } from '@/lib/supabase';
import { getPlayerLiveStats } from '@/lib/blizzard';
import { getPlayerHistory as readHistory } from '@/lib/playerHistory';
import { createRateLimiter } from '@/lib/rateLimit';

type SearchPlayer = { accountId: string; rating: number };
type SearchPlayersResult =
  | { success: true; players: SearchPlayer[] }
  | { success: false; error: string };

const allowSearch = createRateLimiter(30, 60_000);

/** Player rating history, newest 500 snapshots in chronological order. */
export async function getPlayerHistory(name: string, region?: string) {
  return { success: true, history: await readHistory(name, region) };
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
 * Retrieves live player stats from the Blizzard API.
 * Read-only: history is written by the scheduled sync alone.
 * @param name - The player's account ID (battle tag)
 */
export async function getPlayerLive(name: string) {
  try {
    const live = await getPlayerLiveStats(name);
    return { success: true, live };
  } catch (error) {
    console.error("Live Action Error:", error);
    return { success: false, error: "Live data unavailable" };
  }
}
