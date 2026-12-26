import { describe, it, expect, vi } from 'vitest';
import { fetchRegion } from '../../scripts/fetch-leaderboard.mjs';

const ok = (body: unknown) => ({ ok: true, json: async () => body });
const pageOf = (url: string) => Number(new URL(url).searchParams.get('page'));
const sleep = async () => {};

describe('fetchRegion', () => {
  it('retries a 503 and keeps the whole list', async () => {
    let failures = 1;
    const fetch = vi.fn(async (url: string) => pageOf(url) === 7 && failures-- > 0
      ? { ok: false, status: 503 }
      : ok({ seasonId: 9, leaderboard: { rows: [{ accountid: `p${pageOf(url)}`, rating: 1, rank: pageOf(url) }] } }));
    const { rows, seasonId } = await fetchRegion('EU', undefined, { fetch, sleep });
    expect(rows).toHaveLength(20);
    expect(seasonId).toBe(9);
    expect(fetch).toHaveBeenCalledTimes(21);
  });

  it('fails the whole region when one page stays down', async () => {
    const fetch = vi.fn(async (url: string) => pageOf(url) === 7 ? { ok: false, status: 503 } : ok({}));
    await expect(fetchRegion('CN', 9, { fetch, sleep })).rejects.toThrow('page 7: answered 503');
  });
});
