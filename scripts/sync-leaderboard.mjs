#!/usr/bin/env node
/**
 * Leaderboard sync script — runs in GitHub Actions (outside Vercel) so the
 * scheduled data sync does not consume Vercel Fluid Active CPU.
 *
 * Required env vars:
 *   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 * Optional:
 *   CN_SEASON_ID (default 19)
 *   FORCE_CLEANUP=1 to run the 30-day cleanup regardless of hour
 */

import { createClient } from '@supabase/supabase-js';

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
const CN_SEASON_ID = parseInt(process.env.CN_SEASON_ID || '19', 10);
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;
const INSERT_BATCH_SIZE = 250;
const SUPABASE_TIMEOUT_MS = 15_000;
const INSERT_MAX_RETRIES = 2;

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

async function insertWithRetry(rows, label) {
  let lastError = null;
  for (let attempt = 0; attempt < INSERT_MAX_RETRIES; attempt++) {
    try {
      const result = await Promise.race([
        supabase.from('leaderboard_history').insert(rows),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Supabase insert timeout')), SUPABASE_TIMEOUT_MS)
        ),
      ]);
      if (!result.error) return { error: null };
      lastError = result.error;
    } catch (error) {
      lastError = error;
    }
    const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
    console.warn(`[${label}] Insert retry ${attempt + 1}/${INSERT_MAX_RETRIES} after ${delay}ms`);
    if (attempt < INSERT_MAX_RETRIES - 1) await sleep(delay);
  }
  console.error(`[${label}] Insert failed:`, lastError);
  return { error: lastError };
}

async function fetchCnLeaderboard(page) {
  const apiPage = ((page - 1) * 25) + 1;
  const res = await fetchWithRetry(
    `${CN_API_BASE}/game/ranks?mode_name=battlegrounds&season_id=${CN_SEASON_ID}&page=${apiPage}&page_size=25`,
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

  if (region === 'CN') {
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
    regionPlayers = results.flatMap((data) => data.leaderboard?.rows || []);
  }

  stats.fetched = regionPlayers.length;
  return { regionPlayers, stats };
}

async function cleanupOldRows() {
  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { count: oldRowCount } = await Promise.race([
      supabase.from('leaderboard_history').select('id', { count: 'exact', head: true }).lt('created_at', cutoff),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Cleanup count timeout')), 10_000)),
    ]);

    if (oldRowCount && oldRowCount > 0) {
      await Promise.race([
        supabase.from('leaderboard_history').delete().lt('created_at', cutoff),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Cleanup delete timeout')), 30_000)),
      ]);
      console.log(`[SYNC] Cleanup: removed ${oldRowCount} rows older than 30 days`);
    } else {
      console.log('[SYNC] Cleanup: nothing to remove');
    }
  } catch (err) {
    console.warn('[SYNC] Cleanup failed (non-critical):', err);
  }
}

async function main() {
  const syncStats = {};
  let totalInserted = 0;
  let totalErrors = 0;
  const now = new Date().toISOString();

  for (const region of REGIONS) {
    const { regionPlayers, stats } = await fetchRegion(region);
    syncStats[region] = stats;

    const rows = regionPlayers
      .filter((p) => p && p.accountid)
      .map((p) => ({
        accountId: p.accountid,
        rating: p.rating,
        rank: p.rank,
        region,
        created_at: now,
      }));

    for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
      const batch = rows.slice(i, i + INSERT_BATCH_SIZE);
      const { error } = await insertWithRetry(batch, `${region} batch ${Math.floor(i / INSERT_BATCH_SIZE) + 1}`);
      if (error) {
        totalErrors += batch.length;
      } else {
        totalInserted += batch.length;
      }
    }
    console.log(`[SYNC] ${region}: fetched ${stats.fetched}, page errors ${stats.errors}`);
  }

  console.log('[SYNC] Stats:', JSON.stringify(syncStats));

  if (totalInserted === 0) {
    console.error('[SYNC] No rows inserted at all');
    process.exit(1);
  }

  const hour = new Date().getUTCHours();
  if (hour === 0 || process.env.FORCE_CLEANUP === '1') {
    await cleanupOldRows();
  }

  console.log(`[SYNC] Done. Rows inserted: ${totalInserted}, Errors: ${totalErrors}`);
}

main().catch((err) => {
  console.error('[SYNC] Fatal error:', err);
  process.exit(1);
});
