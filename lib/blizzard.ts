import { supabaseAdmin } from './supabase';
import { unstable_cache } from 'next/cache';
import { getCurrentPlayers } from './snapshots';
import type { BlizzardLeaderboardRow, BlizzardLeaderboardData, BlizzardPlayerLive } from './types';

const REVALIDATE_SECONDS = 600;
const CACHE_LEADERBOARD_SECONDS = 600; // the sync runs every 2 hours, 10 minutes is fresh enough
const CACHE_PLAYER_LIVE_SECONDS = 600;

// In-memory cache for player live stats to avoid redundant lookups within the cache window
// Key: lowercase player name, Value: { result, expiry }
const playerLiveCache = new Map<string, { result: BlizzardPlayerLive | null; expiry: number }>();
const PLAYER_LIVE_CACHE_TTL_MS = CACHE_PLAYER_LIVE_SECONDS * 1000;
const PLAYER_LIVE_CACHE_MAX_SIZE = 500;

function evictExpiredCacheEntries() {
  const now = Date.now();
  for (const [key, entry] of playerLiveCache) {
    if (entry.expiry <= now) {
      playerLiveCache.delete(key);
    }
  }
}

function getCachedPlayerLive(key: string): BlizzardPlayerLive | null | undefined {
  const entry = playerLiveCache.get(key);
  if (!entry) return undefined;
  if (entry.expiry <= Date.now()) {
    playerLiveCache.delete(key);
    return undefined;
  }
  return entry.result;
}

function setCachedPlayerLive(key: string, result: BlizzardPlayerLive | null) {
  if (playerLiveCache.size >= PLAYER_LIVE_CACHE_MAX_SIZE) {
    evictExpiredCacheEntries();
    if (playerLiveCache.size >= PLAYER_LIVE_CACHE_MAX_SIZE) {
      const firstKey = playerLiveCache.keys().next().value;
      if (firstKey !== undefined) playerLiveCache.delete(firstKey);
    }
  }
  playerLiveCache.set(key, { result, expiry: Date.now() + PLAYER_LIVE_CACHE_TTL_MS });
}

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

/**
 * Live data first, the last sync when Blizzard fails (CN is only ever read from the database).
 * Throws when neither works, so an empty board is never cached and the last good page stays up.
 */
const getRegionPlayers = unstable_cache(
  async (region: string): Promise<BlizzardLeaderboardRow[]> => {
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
          return live.map(p => ({ ...p, region, lastRating: ratings.get(p.accountid.toLowerCase()) ?? p.rating }));
        }
      } catch (error) {
        console.error(`[Blizzard] Live ${region} unavailable, using the database:`, error);
        liveFailed = true;
      }
    }

    const stored = await getCurrentPlayers(region);
    if (!stored.length && liveFailed) throw new Error(`No leaderboard data for ${region}`);
    return stored.map(r => ({ rank: r.rank, accountid: r.accountId, rating: r.rating, lastRating: r.rating_24h, region }));
  },
  ['region-leaderboard'],
  { revalidate: CACHE_LEADERBOARD_SECONDS, tags: ['leaderboard'] }
);

/** One page of a region, or of all regions combined and re-ranked by rating. */
export async function getLeaderboardPage(regions: string[], page: number) {
  const lists = await Promise.all(regions.map(region => getRegionPlayers(region)));
  const players = lists.length === 1
    ? lists[0]
    : lists.flat().sort((a, b) => b.rating - a.rating).map((p, i) => ({ ...p, rank: i + 1 }));

  return { players: players.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: players.length };
}

export const getPlayerLiveStats = unstable_cache(
  async (name: string, preferredRegion?: string | null): Promise<BlizzardPlayerLive | null> => {
    // Check in-memory cache first
    const cacheKey = name.toLowerCase();
    const cached = getCachedPlayerLive(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const regions = ['EU', 'US', 'AP', 'CN'];
    const PREFERRED_PAGES = 10;
    const OTHER_PAGES = 3; // Reduced from 5: most players won't be in non-preferred regions

    // If no preferred region provided, try to get from recent history
    if (!preferredRegion) {
      try {
        const { data: history } = await supabaseAdmin
          .from('leaderboard_history')
          .select('region')
          .eq('accountId', name)
          .order('created_at', { ascending: false })
          .limit(1);
        if (history?.[0]?.region) {
          preferredRegion = history[0].region;
        }
      } catch {
        // Ignore — fall back to default order
      }
    }

    const orderedRegions = preferredRegion
      ? [preferredRegion, ...regions.filter(r => r !== preferredRegion)]
      : regions;

    for (const region of orderedRegions) {
      try {
        // CN: query database instead of live API per architecture convention
        if (region === 'CN') {
          try {
            const { data: cnPlayers } = await supabaseAdmin
              .from('players')
              .select('accountId, rating, rank')
              .eq('region', 'CN')
              .eq('in_top', true)
              .ilike('accountId', name)
              .limit(1);

            if (cnPlayers && cnPlayers.length > 0) {
              const p = cnPlayers[0];
              const result = {
                rank: p.rank,
                accountid: p.accountId,
                rating: p.rating,
                region: 'CN',
              };
              setCachedPlayerLive(cacheKey, result);
              return result;
            }
          } catch (e) {
            console.error(`[Blizzard CN] DB error searching for ${name}:`, e);
          }
          continue;
        }

        // EU, US, AP use standard Blizzard API
        const pagesToScan = region === preferredRegion ? PREFERRED_PAGES : OTHER_PAGES;
        const pageRequests = Array.from({ length: pagesToScan }, (_, i) =>
          fetchWithRetry(
            `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=battlegrounds&page=${i + 1}`,
            { next: { revalidate: REVALIDATE_SECONDS } },
            2, // 2 retry attempts for player search
            `[Blizzard ${region} player search] page ${i + 1}`
          )
            .then(res => {
              if (!res.ok) return { leaderboard: { rows: [] } };
              return res.json();
            })
            .catch(() => ({ leaderboard: { rows: [] } }))
        );

        const pagesResults = await Promise.all(pageRequests);
        const rows = pagesResults.flatMap(d => d.leaderboard?.rows || []);
        const match = rows.find(
          (r: BlizzardLeaderboardRow) => r.accountid.toLowerCase() === name.toLowerCase()
        );

        if (match) {
          const result = { ...match, region };
          setCachedPlayerLive(cacheKey, result);
          return result;
        }
      } catch (e) {
        console.error(`[Blizzard] Error scanning ${region}:`, e);
      }
    }

    setCachedPlayerLive(cacheKey, null);
    return null;
  },
  ['player-live'],
  { revalidate: CACHE_PLAYER_LIVE_SECONDS, tags: ['player-live'] }
);
