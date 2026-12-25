// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createHelix, findMatches, selectCandidates } from '../../scripts/discover-socials.mjs';

describe('selectCandidates', () => {
  it('skips CN, invalid logins, saved links and earlier Twitch submissions', () => {
    const players = [
      { accountId: 'Fresh_One', region: 'EU' },
      { accountId: 'fresh_one', region: 'US' },
      { accountId: 'china', region: 'CN' },
      { accountId: 'abc', region: 'EU' },
      { accountId: '_under', region: 'EU' },
      { accountId: 'Ünicode', region: 'EU' },
      { accountId: 'Linked', region: 'EU' },
      { accountId: 'Rejected', region: 'EU' },
      { accountId: 'OtherPlatform', region: 'AP' },
    ];
    const result = selectCandidates(
      players,
      [{ accountid: 'linked' }],
      [
        { player_name: 'REJECTED', platform: 'twitch' },
        { player_name: 'OtherPlatform', platform: 'youtube' },
      ],
    );
    expect([...result.keys()]).toEqual(['fresh_one', 'otherplatform']);
  });
});

describe('findMatches', () => {
  it('keeps only channels with Hearthstone activity and records why', async () => {
    const logins = ['bycategory', 'byvod', 'byclip', 'nohearth'];
    const helix = vi.fn(async (endpoint: string, params: unknown) => {
      if (endpoint === 'games') return { data: [{ id: 'hs' }] };
      if (endpoint === 'users') return { data: logins.map((login) => ({ id: login, login })) };
      if (endpoint === 'channels') {
        return { data: logins.map((id) => ({ broadcaster_id: id, game_id: id === 'bycategory' ? 'hs' : 'other' })) };
      }
      if (endpoint === 'videos') return { data: [{ user_id: 'byvod' }], pagination: {} };
      const { broadcaster_id } = params as { broadcaster_id: string };
      return { data: [{ game_id: broadcaster_id === 'byclip' ? 'hs' : 'other' }] };
    });

    const rows = await findMatches(helix, new Map(logins.map((login) => [login, login.toUpperCase()])));

    expect(rows.map((r) => [r.player_name, r.source])).toEqual([
      ['BYCATEGORY', 'auto:category'],
      ['BYVOD', 'auto:vod'],
      ['BYCLIP', 'auto:clip'],
    ]);
    expect(rows.every((r) => r.status === 'pending' && r.platform === 'twitch')).toBe(true);
  });
});

describe('createHelix', () => {
  it('waits for the reset on 429 and when the bucket is nearly empty', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'ratelimit-reset': '10' } }))
      .mockResolvedValueOnce(Response.json({ data: [] }, { headers: { 'ratelimit-reset': '20', 'ratelimit-remaining': '1' } }));
    const sleep = vi.fn(async () => {});
    const helix = createHelix({ clientId: 'id', token: 't', fetch, sleep, now: () => 0 });

    await expect(helix('users', { login: 'a' })).resolves.toEqual({ data: [] });
    expect(sleep.mock.calls).toEqual([[10_500], [20_500]]);
  });

  it('does not retry a client error', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('', { status: 401 }));
    const helix = createHelix({ clientId: 'id', token: 't', fetch, sleep: async () => {} });

    await expect(helix('users', {})).rejects.toThrow('401');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
