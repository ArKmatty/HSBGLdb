import { supabaseAdmin } from './supabase';
import { unstable_cache } from 'next/cache';
import { getCurrentPlayers, type CurrentPlayer } from './snapshots';
import { REGION_CODES } from './home';
import type { BlizzardLeaderboardRow, BlizzardLeaderboardData, BlizzardPlayerLive } from './types';

const REVALIDATE_SECONDS = 600;
const CACHE_LEADERBOARD_SECONDS = 600; // the sync runs every 2 hours, 10 minutes is fresh enough

/**
 * Fetch with exponential backoff retry
 * @param url - URL to fetch
 * @param options - Fetch options
 * @param maxRetries - Maximum number of retry attempts
 * @param label - Label for logging
 * @param baseDelay - Base delay in ms (default: 300ms)
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries: number = 3,
  label: string = 'fetch',
  baseDelay: number = 300
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      return response;
    } catch (error) {
      lastError = error as Error;
      const delay = baseDelay * Math.pow(2, attempt);
      console.warn(`[${label}] Retry ${attempt + 1}/${maxRetries} after ${delay}ms:`, error);
      if (attempt < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError || new Error(`[${label}] Failed after ${maxRetries} attempts`);
}

export const PAGE_SIZE = 100;
const API_PAGES = 20; // 25 players each: the 500 per region that the sync tracks

/** The live top 500 of a region. Throws if any page fails: a list with holes is worse than none. */
async function fetchLivePlayers(region: string): Promise<BlizzardLeaderboardRow[]> {
  const pages = await Promise.all(
    Array.from({ length: API_PAGES }, async (_, i) => {
      const res = await fetchWithRetry(
        `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=battlegrounds&page=${i + 1}`,
        { next: { revalidate: REVALIDATE_SECONDS } },
        3,
        `Blizzard ${region} page ${i + 1}`
      );
      if (!res.ok) throw new Error(`Blizzard ${region} page ${i + 1} answered ${res.status}`);
      const data = await res.json() as BlizzardLeaderboardData;
      return data.leaderboard?.rows || [];
    })
  );
  return pages.flat();
}

const lastSync = (rows: CurrentPlayer[]) =>
  rows.reduce((max, r) => Math.max(max, Date.parse(r.updated_at) || 0), 0) || null;

interface RegionBoard {
  players: BlizzardLeaderboardRow[];
  updatedAt: number | null; // when these ratings were read
  syncedAt: number | null; // last sync, the source of the 24h change
}

/**
 * Live data first, the last sync when Blizzard fails (CN is only ever read from the database).
 * Throws when neither works, so an empty board is never cached and the last good page stays up.
 */
const getRegionBoard = unstable_cache(
  async (region: string): Promise<RegionBoard> => {
    let liveFailed = false;
    if (region !== 'CN') {
      try {
        const live = await fetchLivePlayers(region);
        if (live.length) {
          const known = await getCurrentPlayers(region).catch((error) => {
            console.error(`[Blizzard] Trend data unavailable for ${region}:`, error);
            return [];
          });
          const ratings = new Map(known.map(r => [r.accountId.toLowerCase(), r.rating_24h]));
          return {
            players: live.map(p => ({ ...p, region, lastRating: ratings.get(p.accountid.toLowerCase()) })),
            updatedAt: Date.now(),
            syncedAt: lastSync(known),
          };
        }
      } catch (error) {
        console.error(`[Blizzard] Live ${region} unavailable, using the database:`, error);
        liveFailed = true;
      }
    }

    const stored = await getCurrentPlayers(region);
    if (!stored.length && liveFailed) throw new Error(`No leaderboard data for ${region}`);
    const syncedAt = lastSync(stored);
    return {
      players: stored.map(r => ({ rank: r.rank, accountid: r.accountId, rating: r.rating, lastRating: r.rating_24h, region })),
      updatedAt: syncedAt,
      syncedAt,
    };
  },
  ['region-board'],
  { revalidate: CACHE_LEADERBOARD_SECONDS, tags: ['leaderboard'] }
);

const oldest = (times: (number | null)[]) => {
  const known = times.filter((t): t is number => t !== null);
  return known.length ? Math.min(...known) : null;
};

/**
 * One page of a region, or of all regions combined and re-ranked by rating.
 * Movers and fallers come from the same rows, so they always agree with the table.
 */
export async function getLeaderboardPage(regions: string[], page: number) {
  const boards = await Promise.all(regions.map(region => getRegionBoard(region)));
  const players = boards.length === 1
    ? boards[0].players
    : boards.flatMap(b => b.players).sort((a, b) => b.rating - a.rating).map((p, i) => ({ ...p, rank: i + 1 }));

  const changes = players.map(p => ({
    accountid: p.accountid, rating: p.rating, region: p.region!, diff: p.rating - (p.lastRating ?? p.rating),
  }));

  return {
    players: players.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: players.length,
    movers: changes.filter(p => p.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, 5),
    fallers: changes.filter(p => p.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, 5),
    updatedAt: oldest(boards.map(b => b.updatedAt)),
    syncedAt: oldest(boards.map(b => b.syncedAt)),
  };
}

// Throws on error so that a failed query is never cached as "unknown player"
const findStoredPlayer = unstable_cache(
  async (name: string): Promise<BlizzardPlayerLive | null> => {
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('region, accountId, rating, rank')
      .ilike('accountId', name.replace(/[\\%_]/g, '\\$&'))
      .eq('in_top', true)
      .gte('updated_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order('rating', { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const p = data?.[0];
    return p ? { region: p.region, accountid: p.accountId, rating: p.rating, rank: p.rank } : null;
  },
  ['stored-player'],
  { revalidate: 7200, tags: ['leaderboard'] } // as long as the player pages that read it
);

/**
 * Current rank and rating of a player, from the last sync. Blizzard is asked only for a
 * player the database lacks (entered the top 500 since then, or database unreachable).
 */
export async function getPlayerLiveStats(name: string): Promise<BlizzardPlayerLive | null> {
  try {
    const stored = await findStoredPlayer(name.toLowerCase());
    if (stored) return stored;
  } catch (error) {
    console.error(`[Blizzard] Database lookup failed for ${name}:`, error);
  }

  const boards = await Promise.allSettled(
    REGION_CODES.filter(r => r !== 'CN').map(region => getRegionBoard(region))
  );
  for (const board of boards) {
    if (board.status !== 'fulfilled') continue;
    const match = board.value.players.find(p => p.accountid.toLowerCase() === name.toLowerCase());
    if (match) return { ...match, region: match.region! };
  }
  return null;
}
