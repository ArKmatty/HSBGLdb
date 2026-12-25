import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { stored } = vi.hoisted(() => ({ stored: vi.fn() }));
vi.mock('../supabase', () => ({ supabaseAdmin: {} }));
vi.mock('../snapshots', () => ({ getCurrentPlayers: stored }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

import { getLeaderboardPage } from '../blizzard';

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
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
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
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
    await expect(getLeaderboardPage(['EU'], 1)).rejects.toThrow();
    stored.mockRejectedValue(new Error('db down'));
    await expect(getLeaderboardPage(['CN'], 1)).rejects.toThrow();
  });
});
