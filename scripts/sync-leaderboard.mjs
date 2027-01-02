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
import { fetchRegion } from './fetch-leaderboard.mjs';
import { thresholds } from './mmr.mjs';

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

/** The day's thresholds; a later run of the same day overwrites them. */
async function saveThresholds(region, season, rows, now) {
  const { error } = await supabase
    .from('mmr_daily')
    .upsert({ region, day: now.slice(0, 10), season, ratings: thresholds(rows) })
    .abortSignal(AbortSignal.timeout(30_000));
  if (error) console.error(`[${region}] Thresholds not saved:`, error.message);
  return !error;
}

async function main() {
  const now = new Date().toISOString();
  const failed = [];

  // Blizzard uses the same season number everywhere; learned from the first region that answers
  let seasonId;

  for (const region of REGIONS) {
    let rows = [];
    try {
      ({ rows, seasonId } = await fetchRegion(region, seasonId));
    } catch (error) {
      // Saving a partial list would mark the missing players as dropped out
      console.error(`[${region}] Fetch failed:`, error.message);
    }

    // An empty answer would mark every player as dropped out, so skip it
    const changes = rows.length ? await saveRegion(region, rows, now) : null;
    const saved = changes !== null && (!seasonId || (await saveThresholds(region, seasonId, rows, now)));
    if (!saved) failed.push(region);
    console.log(`[SYNC] ${region}: fetched ${rows.length}, changes ${changes ?? 'not saved'}`);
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
