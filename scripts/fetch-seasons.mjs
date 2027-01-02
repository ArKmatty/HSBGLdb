#!/usr/bin/env node
/**
 * Writes lib/mmrSeasons.json: the final thresholds of past seasons, which Blizzard still serves.
 * Run by hand when a new season starts: `node scripts/fetch-seasons.mjs`.
 */
import { writeFile } from 'node:fs/promises';
import { MMR_RANKS, thresholds } from './mmr.mjs';

const FIRST_SEASON = 7; // season 6 used a much lower rating scale
const PAGES = [...new Set(MMR_RANKS.map((rank) => Math.ceil(rank / 25)))];
const BLIZZARD = 'https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?leaderboardId=battlegrounds';
const CN = 'https://webapi.blizzard.cn/hs-rank-api-server/api/game/ranks?mode_name=battlegrounds&page_size=25';

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

async function fetchSeason(region, season) {
  const pages = await Promise.all(PAGES.map(async (page) => {
    if (region === 'CN') {
      const data = await fetchJson(`${CN}&season_id=${season}&page=${page}`);
      return (data.data?.list ?? []).map((p) => ({ rank: p.position, rating: p.score }));
    }
    const data = await fetchJson(`${BLIZZARD}&region=${region}&seasonId=${season}&page=${page}`);
    return data.leaderboard?.rows ?? [];
  }));
  const values = thresholds(pages.flat());
  return values.every((v) => v !== null) ? values : null;
}

const { seasonId: current } = await fetchJson(`${BLIZZARD}&region=EU&page=1`);
const result = {};
for (const region of ['EU', 'US', 'AP', 'CN']) {
  result[region] = {};
  for (let season = FIRST_SEASON; season < current; season++) {
    const values = await fetchSeason(region, season);
    if (values) result[region][season] = values;
  }
  console.log(`${region}: seasons ${Object.keys(result[region]).join(', ')}`);
}
await writeFile(new URL('../lib/mmrSeasons.json', import.meta.url), `${JSON.stringify(result)}\n`);
