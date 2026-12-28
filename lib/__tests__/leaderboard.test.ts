import { bucketizeHistory } from '../stats';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { stored, db } = vi.hoisted(() => ({ stored: vi.fn(), db: { pattern: '', result: {} as object } }));
// Every builder method chains; awaiting the chain answers db.result
vi.mock('../supabase', () => {
  const q: object = new Proxy({}, {
    get: (_, key) => key === 'then'
      ? (ok: (v: unknown) => unknown) => ok(db.result)
      : (...args: string[]) => { if (key === 'ilike') db.pattern = args[1]; return q; },
  });
  return { supabaseAdmin: { from: () => q } };
});
vi.mock('../snapshots', () => ({ getCurrentPlayers: stored }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

import { findPlayer, getLeaderboardPage } from '../blizzard';

const player = (accountId: string, rating: number, rank = 1) => ({ accountId, rating, rank, rating_24h: rating - 10 });
const json = (rows: unknown[]) => ({ ok: true, json: async () => ({ leaderboard: { rows } }) });
// 25 players on each of the first `pages` API pages, like Blizzard
const blizzard = (pages: number) => vi.fn(async (url: string) => {
  const page = Number(new URL(url).searchParams.get('page'));
  return json(page > pages ? [] : Array.from({ length: 25 }, (_, i) => {
    const rank = (page - 1) * 25 + i + 1;
    return { rank, accountid: `p${rank}`, rating: 20000 - rank };
  }));
});

// An error status, not a rejection: a rejected fetch is retried after the test ends, on the real network
const down = () => vi.fn(async () => ({ ok: false, status: 503 }));

beforeEach(() => { stored.mockReset(); stored.mockResolvedValue([]); });
afterEach(() => vi.unstubAllGlobals());

describe('leaderboard pages', () => {
  it('shows 100 players per page and counts the real total', async () => {
    vi.stubGlobal('fetch', blizzard(18));
    const first = await getLeaderboardPage(['US'], 1);
    expect(first.players).toHaveLength(100);
    expect(first.total).toBe(450);
    expect((await getLeaderboardPage(['US'], 5)).players).toHaveLength(50);
    expect((await getLeaderboardPage(['US'], 6)).players).toEqual([]);
  });

  it('ranks the combined board by rating and keeps the region', async () => {
    vi.stubGlobal('fetch', down());
    stored.mockImplementation(async (region: string) => region === 'EU'
      ? [player('a', 100, 1), player('b', 50, 2)] : [player('c', 80, 1)]);
    const { players } = await getLeaderboardPage(['EU', 'US'], 1);
    expect(players.map(p => [p.rank, p.accountid, p.region])).toEqual([[1, 'a', 'EU'], [2, 'c', 'US'], [3, 'b', 'EU']]);
  });

  it('falls back to the database when any Blizzard page fails', async () => {
    const live = blizzard(20);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('page=7') ? { ok: false, status: 500 } : live(url)));
    stored.mockResolvedValue([player('saved', 9000, 3)]);
    const { players } = await getLeaderboardPage(['AP'], 1);
    expect(players).toEqual([{ rank: 3, accountid: 'saved', rating: 9000, lastRating: 8990, region: 'AP' }]);
  });

  it('throws instead of returning an empty board when both sources fail', async () => {
    vi.stubGlobal('fetch', down());
    await expect(getLeaderboardPage(['EU'], 1)).rejects.toThrow();
    stored.mockRejectedValue(new Error('db down'));
    await expect(getLeaderboardPage(['CN'], 1)).rejects.toThrow();
  });
});

describe('movers, timestamps and player lookup', () => {
  const sync = '2026-12-25T00:00:00.000Z';

  it('takes movers and fallers of every region from the same rows as the table', async () => {
    vi.stubGlobal('fetch', down());
    stored.mockImplementation(async (region: string) => [
      { accountId: `${region}up`, rating: 9000, rank: 1, rating_24h: region === 'US' ? 8000 : 8900, updated_at: sync },
      { accountId: `${region}down`, rating: 8000, rank: 2, rating_24h: 8050, updated_at: sync },
    ]);
    const { movers, fallers, syncedAt } = await getLeaderboardPage(['EU', 'US'], 1);
    expect(movers).toEqual([
      { accountid: 'USup', rating: 9000, region: 'US', diff: 1000 },
      { accountid: 'EUup', rating: 9000, region: 'EU', diff: 100 },
    ]);
    expect(fallers.map(f => f.diff)).toEqual([-50, -50]);
    expect(syncedAt).toBe(Date.parse(sync));
  });

  it('dates live ratings at fetch time, not at the last sync', async () => {
    vi.stubGlobal('fetch', blizzard(1));
    stored.mockResolvedValue([{ ...player('p1', 100), updated_at: sync }]);
    const before = Date.now();
    const { updatedAt, syncedAt } = await getLeaderboardPage(['EU'], 1);
    expect(updatedAt).toBeGreaterThanOrEqual(before);
    expect(syncedAt).toBe(Date.parse(sync));
  });

  it('reads a player from the database without calling Blizzard', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    db.result = { data: [{ region: 'US', accountId: 'Bob_1', rating: 9000, rank: 4, in_top: true, updated_at: new Date().toISOString() }], error: null };
    expect((await findPlayer('bob_1'))?.live).toEqual({ region: 'US', accountid: 'Bob_1', rating: 9000, rank: 4 });
    expect(db.pattern).toBe('bob\\_1'); // "_" is a wildcard for ILIKE
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks Blizzard only for a player the database lacks', async () => {
    vi.stubGlobal('fetch', blizzard(1));
    db.result = { data: [], error: null };
    expect((await findPlayer('P3'))?.live).toMatchObject({ accountid: 'p3', rank: 3, region: 'EU' });
    expect(await findPlayer('nobody')).toBeNull();
  });

  it('keeps a former player known, without live stats or a Blizzard call', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    db.result = { data: [{ region: 'AP', accountId: 'Old', rating: 9000, rank: 4, in_top: false, updated_at: sync }], error: null };
    expect(await findPlayer('old')).toEqual({ accountid: 'Old', region: 'AP', live: null, others: [] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lists the same name in other regions, and keeps an old CN sync current', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const row = (region: string, rating: number, updated_at: string) =>
      ({ region, accountId: 'Sam', rating, rank: 5, in_top: true, updated_at });
    const now = new Date().toISOString();
    db.result = { data: [row('US', 9000, now), row('CN', 8000, sync), row('EU', 7000, sync)], error: null };
    const found = await findPlayer('sam');
    expect(found?.region).toBe('US');
    expect(found?.others).toEqual([{ region: 'CN', rank: 5, rating: 8000 }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tells an unknown name from a database failure', async () => {
    vi.stubGlobal('fetch', blizzard(1));
    db.result = { data: [], error: null };
    expect(await findPlayer('nobody')).toBeNull();
    db.result = { data: null, error: { message: 'db down' } };
    await expect(findPlayer('nobody')).rejects.toThrow('db down');
  });
});

describe('bucketizeHistory with a short history', () => {
  it('keeps two points when everything falls in one bucket', () => {
    const points = [0, 1000, 2000].map(timestamp => ({ mmr: 20035, date: '', timestamp }));
    expect(bucketizeHistory(points, '7d').map(p => p.timestamp)).toEqual([0, 2000]);
  });
});
