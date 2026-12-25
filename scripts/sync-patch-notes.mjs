#!/usr/bin/env node
/**
 * Patch notes sync — runs in GitHub Actions after the leaderboard sync.
 * Required env vars: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY
 * `--dry-run` prints what would be saved and needs neither.
 */

import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { toRows } from './patch-parser.mjs';

// Undocumented endpoint behind the news page: if it changes, this run fails and opens an issue
const ARTICLES_URL = 'https://hearthstone.blizzard.com/en-us/api/blog/articleList/?page=1&pageSize=50';

async function main() {
  const res = await fetch(ARTICLES_URL, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`articleList answered ${res.status}`);
  const rows = toRows(await res.json()).map((row) => ({
    ...row,
    content_hash: createHash('sha256').update(JSON.stringify(row)).digest('hex'),
  }));

  if (process.argv.includes('--dry-run')) {
    for (const r of rows) console.log(r.published_at.slice(0, 10), r.id, `${r.blocks.length} blocks`, r.title);
    return;
  }

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: saved, error: readError } = await supabase
    .from('patch_notes')
    .select('id, content_hash')
    .in('id', rows.map((r) => r.id));
  if (readError) throw new Error(`Read failed: ${readError.message}`);

  const hashes = new Map(saved.map((r) => [r.id, r.content_hash]));
  const changed = rows.filter((r) => hashes.get(r.id) !== r.content_hash);
  if (changed.length) {
    const { error } = await supabase.from('patch_notes').upsert(changed, { onConflict: 'id' });
    if (error) throw new Error(`Save failed: ${error.message}`);
  }
  console.log(`[PATCH] ${rows.length} Battlegrounds articles, ${changed.length} new or updated`);
}

main().catch((err) => {
  console.error('[PATCH] Fatal error:', err.message);
  process.exit(1);
});
