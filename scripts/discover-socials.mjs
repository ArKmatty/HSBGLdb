#!/usr/bin/env node
/**
 * Finds Twitch channels for Top 500 players and queues them as pending
 * submissions, to be approved in /admin/socials. Runs outside Vercel.
 *
 *   node --env-file=.env.local scripts/discover-socials.mjs [--dry-run]
 *
 * Required env vars: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL),
 * SUPABASE_SERVICE_ROLE_KEY, TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET.
 *
 * The workflow logs are public: print counts only, never player or channel names.
 */

import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const BATCH = 100; // Helix maximum for logins and broadcaster ids
const VOD_PAGES = 5; // Helix returns at most 500 videos per game
const MAX_TRIES = 4;
// Twitch login rules; a single invalid login makes Helix reject the whole batch
const TWITCH_LOGIN = /^[a-z0-9][a-z0-9_]{3,24}$/;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const chunks = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Players worth searching: valid Twitch login, no saved link, never proposed before. */
export function selectCandidates(players, socials, submissions) {
  const known = new Set([
    ...socials.map((s) => s.accountid.toLowerCase()),
    ...submissions.filter((s) => s.platform.toLowerCase() === 'twitch').map((s) => s.player_name.toLowerCase()),
  ]);
  const byLogin = new Map();
  for (const { accountId, region } of players) {
    const login = accountId.toLowerCase();
    if (region !== 'CN' && TWITCH_LOGIN.test(login) && !known.has(login)) byLogin.set(login, accountId);
  }
  return byLogin;
}

/** GET from Helix, pausing on the rate limit headers and retrying 429 and server errors. */
export function createHelix({ clientId, token, fetch = globalThis.fetch, sleep = wait, now = Date.now }) {
  return async function helix(endpoint, params) {
    const url = `https://api.twitch.tv/helix/${endpoint}?${new URLSearchParams(params)}`;
    for (let attempt = 1; ; attempt++) {
      let res;
      try {
        res = await fetch(url, {
          headers: { 'Client-Id': clientId, Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(30_000),
        });
      } catch (error) {
        if (attempt >= MAX_TRIES) throw error;
        await sleep(1000 * attempt);
        continue;
      }

      const untilReset = Math.max(0, Number(res.headers.get('ratelimit-reset')) * 1000 - now()) + 500;
      if (res.ok) {
        const remaining = res.headers.get('ratelimit-remaining');
        // Leave a few points for the site, which shares the same Twitch app
        if (remaining !== null && Number(remaining) < 20) await sleep(untilReset);
        return res.json();
      }
      if (attempt >= MAX_TRIES || (res.status !== 429 && res.status < 500)) {
        throw new Error(`Twitch ${endpoint} failed: ${res.status}`);
      }
      await sleep(res.status === 429 ? untilReset : 1000 * attempt);
    }
  };
}

/**
 * A name match alone is not enough: the channel must show Hearthstone activity.
 * Returns pending rows for social_submissions.
 */
export async function findMatches(helix, candidates) {
  const game = (await helix('games', { name: 'Hearthstone' })).data[0];
  if (!game) throw new Error('Hearthstone category not found on Twitch');

  const users = [];
  for (const batch of chunks([...candidates.keys()], BATCH)) {
    users.push(...(await helix('users', batch.map((login) => ['login', login]))).data);
  }

  const lastGame = new Map();
  for (const batch of chunks(users, BATCH)) {
    const { data } = await helix('channels', batch.map((u) => ['broadcaster_id', u.id]));
    for (const channel of data) lastGame.set(channel.broadcaster_id, channel.game_id);
  }

  const vodAuthors = new Set();
  let after;
  for (let page = 0; page < VOD_PAGES; page++) {
    const res = await helix('videos', { game_id: game.id, first: 100, sort: 'time', ...(after && { after }) });
    for (const video of res.data) vodAuthors.add(video.user_id);
    after = res.pagination?.cursor;
    if (!after) break;
  }

  const rows = [];
  for (const user of users) {
    const playerName = candidates.get(user.login);
    if (!playerName) continue;
    let source = null;
    if (lastGame.get(user.id) === game.id) source = 'auto:category';
    else if (vodAuthors.has(user.id)) source = 'auto:vod';
    else {
      const { data } = await helix('clips', { broadcaster_id: user.id, first: 100 });
      if (data.some((clip) => clip.game_id === game.id)) source = 'auto:clip';
    }
    if (source) {
      rows.push({
        player_name: playerName,
        platform: 'twitch',
        username: user.login,
        url: `https://twitch.tv/${user.login}`,
        status: 'pending',
        source,
      });
    }
  }
  console.log(`[Socials] ${users.length} existing channels, ${rows.length} with Hearthstone activity`);
  return rows;
}

/** PostgREST returns at most 1000 rows per request. */
async function selectAll(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) throw new Error(`Supabase read failed: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function getTwitchToken(clientId, clientSecret) {
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Twitch token request failed: ${res.status}`);
  return (await res.json()).access_token;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const { SUPABASE_SERVICE_ROLE_KEY: key, TWITCH_CLIENT_ID: clientId, TWITCH_CLIENT_SECRET: secret } = process.env;
  if (!url || !key || !clientId || !secret) {
    throw new Error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TWITCH_CLIENT_ID or TWITCH_CLIENT_SECRET');
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const [players, socials, submissions] = await Promise.all([
    selectAll(() => supabase.from('players').select('accountId, region')
      .eq('in_top', true).neq('region', 'CN').order('region').order('accountId')),
    selectAll(() => supabase.from('player_socials').select('accountid').order('accountid')),
    selectAll(() => supabase.from('social_submissions').select('player_name, platform').order('id')),
  ]);
  const candidates = selectCandidates(players, socials, submissions);
  console.log(`[Socials] ${players.length} players in the top, ${candidates.size} candidates`);

  const helix = createHelix({ clientId, token: await getTwitchToken(clientId, secret) });
  const rows = await findMatches(helix, candidates);

  const bySource = {};
  for (const row of rows) bySource[row.source] = (bySource[row.source] || 0) + 1;
  console.log('[Socials] By source:', JSON.stringify(bySource));

  if (dryRun) return console.log('[Socials] Dry run: nothing written');
  if (!rows.length) return console.log('[Socials] Nothing to add');
  const { error } = await supabase.from('social_submissions').insert(rows);
  if (error) throw new Error(`Supabase insert failed: ${error.message}`);
  console.log(`[Socials] ${rows.length} pending submissions added`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[Socials]', error.message);
    process.exit(1);
  });
}
