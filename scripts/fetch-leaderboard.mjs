/** Reads one region's top 500 from Blizzard. A region with a missing page is an error, never a shorter list. */

export const PAGES_TO_FETCH = 20; // 20 pages × 25 players = 500 players per region
const CN_API_BASE = 'https://webapi.blizzard.cn/hs-rank-api-server/api';
const MAX_TRIES = 3;
const RETRY_DELAY_MS = 500;
const TIMEOUT_MS = 20_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Retries network errors, timeouts, broken bodies, 429 and 5xx. */
async function fetchJson(url, { fetch = globalThis.fetch, sleep = wait } = {}) {
  for (let attempt = 1; ; attempt++) {
    let retry = true;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return await res.json();
      retry = res.status === 429 || res.status >= 500;
      throw new Error(`answered ${res.status}`);
    } catch (error) {
      if (!retry || attempt >= MAX_TRIES) throw error;
      await sleep(RETRY_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}

/** `seasonId` is needed by CN and returned by the other regions. */
export async function fetchRegion(region, seasonId, deps) {
  if (region === 'CN' && !seasonId) throw new Error('season unknown (no other region answered)');

  const pages = await Promise.all(
    Array.from({ length: PAGES_TO_FETCH }, async (_, i) => {
      const page = i + 1;
      const url = region === 'CN'
        ? `${CN_API_BASE}/game/ranks?mode_name=battlegrounds&season_id=${seasonId}&page=${page}&page_size=25`
        : `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=battlegrounds&page=${page}`;
      try {
        return await fetchJson(url, deps);
      } catch (error) {
        throw new Error(`page ${page}: ${error.message}`);
      }
    })
  );

  const rows = region === 'CN'
    ? pages.flatMap((p) => p.data?.list || []).map((p) => ({ accountId: p.battle_tag, rating: p.score, rank: p.position }))
    : pages.flatMap((p) => p.leaderboard?.rows || []).map((p) => ({ accountId: p.accountid, rating: p.rating, rank: p.rank }));

  return {
    rows: rows.filter((p) => p.accountId),
    seasonId: seasonId ?? pages.find((p) => p.seasonId)?.seasonId,
  };
}
