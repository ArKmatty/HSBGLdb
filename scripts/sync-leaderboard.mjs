#!/usr/bin/env node
/**
 * Leaderboard sync script — runs in GitHub Actions (outside Vercel) so the
 * scheduled data sync does not consume Vercel Fluid Active CPU.
 *
 * Required env vars:
 *   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from '@supabase/supabase-js';
import { cleanupOldRows } from './cleanup.mjs';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('[SYNC] Missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const REGIONS = ['EU', 'US', 'AP', 'CN'];
const PAGES_TO_FETCH = 20; // 20 pages × 25 players = 500 players per region
const CN_API_BASE = 'https://webapi.blizzard.cn/hs-rank-api-server/api';
// Blizzard uses the same season number everywhere; learned from the EU response
let seasonId;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, options, label, maxRetries = MAX_RETRIES) {
  let lastError = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      lastError = error;
      const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
      console.warn(`[${label}] Retry ${attempt + 1}/${maxRetries} after ${delay}ms`);
      if (attempt < maxRetries - 1) await sleep(delay);
    }
  }
  console.error(`[${label}] Failed after ${maxRetries} attempts:`, lastError);
  return { ok: false, status: 0, json: async () => ({}) };
}

/** Store one region: the database keeps the current state and logs only rating changes. */
async function saveRegion(region, rows, now) {
  const { data, error } = await supabase
    .rpc('ingest_snapshot', { p_region: region, p_rows: rows, p_now: now })
    .abortSignal(AbortSignal.timeout(60_000));
  if (error) {
    console.error(`[${region}] Save failed:`, error.message);
    return null;
  }
  return data;
}

async function fetchCnLeaderboard(page) {
  const apiPage = ((page - 1) * 25) + 1;
  const res = await fetchWithRetry(
    `${CN_API_BASE}/game/ranks?mode_name=battlegrounds&season_id=${seasonId}&page=${apiPage}&page_size=25`,
    {},
    `CN Sync page ${apiPage}`
  );
  if (!res.ok) {
    console.error(`[CN Sync] API error: ${res.status} for page ${apiPage}`);
    return [];
  }
  const json = await res.json();
  return (json.data?.list || []).map((item) => ({
    accountid: item.battle_tag,
    rating: item.score,
    rank: item.position,
  }));
}

async function fetchRegion(region) {
  const stats = { fetched: 0, errors: 0 };
  let regionPlayers = [];

  if (region === 'CN' && !seasonId) {
    console.error('[CN Sync] Season unknown (EU fetch failed), skipping CN');
  } else if (region === 'CN') {
    const results = await Promise.all(
      Array.from({ length: PAGES_TO_FETCH }, (_, i) => fetchCnLeaderboard(i + 1))
    );
    regionPlayers = results.flat();
  } else {
    const pageRequests = Array.from({ length: PAGES_TO_FETCH }, (_, i) => {
      const page = i + 1;
      return fetchWithRetry(
        `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=battlegrounds&page=${page}`,
        {},
        `${region} Sync page ${page}`
      ).then((res) => {
        if (!res.ok) {
          stats.errors++;
          return { leaderboard: { rows: [] } };
        }
        return res.json();
      });
    });
    const results = await Promise.all(pageRequests);
    seasonId ??= results.find((data) => data.seasonId)?.seasonId;
    regionPlayers = results.flatMap((data) => data.leaderboard?.rows || []);
  }

  stats.fetched = regionPlayers.length;
  return { regionPlayers, stats };
}

async function main() {
  const now = new Date().toISOString();
  const failed = [];

  for (const region of REGIONS) {
    const { regionPlayers, stats } = await fetchRegion(region);
    const rows = regionPlayers
      .filter((p) => p && p.accountid)
      .map((p) => ({ accountId: p.accountid, rating: p.rating, rank: p.rank }));

    // An empty answer would mark every player as dropped out, so skip it
    const changes = rows.length ? await saveRegion(region, rows, now) : null;
    if (changes === null) failed.push(region);
    console.log(`[SYNC] ${region}: fetched ${stats.fetched}, page errors ${stats.errors}, changes ${changes ?? 'not saved'}`);
  }

  if (failed.length === REGIONS.length) {
    console.error('[SYNC] No region was saved');
    process.exit(1);
  }

  await cleanupOldRows(supabase);

  // Fail the run so the workflow opens an issue
  if (failed.length) throw new Error(`Regions not saved: ${failed.join(', ')}`);
  console.log('[SYNC] Done');
}

main().catch((err) => {
  console.error('[SYNC] Fatal error:', err);
  process.exit(1);
});
