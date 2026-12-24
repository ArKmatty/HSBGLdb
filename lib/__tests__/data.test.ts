import { describe, it, expect, vi } from 'vitest';

const { db } = vi.hoisted(() => ({ db: { rows: [] as Record<string, unknown>[] } }));

// Minimal stand-in for the Supabase query builder over an in-memory table
vi.mock('../supabase', () => {
  const query = () => {
    let out = [...db.rows];
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { out = out.filter(r => r[k] === v); return q; },
      gte: (k: string, v: string) => { out = out.filter(r => String(r[k]) >= v); return q; },
      gt: (k: string, v: number) => { out = out.filter(r => Number(r[k]) > v); return q; },
      lt: (k: string, v: number) => { out = out.filter(r => Number(r[k]) < v); return q; },
      order: (k: string, o: { ascending: boolean }) => {
        out.sort((a, b) => String(a[k]).localeCompare(String(b[k]), 'en', { numeric: true }) * (o.ascending ? 1 : -1));
        return q;
      },
      limit: (n: number) => { out = out.slice(0, n); return q; },
      then: (ok: (v: unknown) => unknown) => ok({ data: out, error: null }),
    };
    return q;
  };
  return { supabaseAdmin: { from: query } };
});
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

import { getPlayerHistory } from '../playerHistory';
import { getMoversAndFallers } from '../snapshots';
import { parseRegionSlug } from '../home';
import { computeStats, pointsInRange } from '../stats';

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const row = (accountId: string, rating: number, created_at: string) =>
  ({ accountId, rating, rank: 1, region: 'EU', created_at });

describe('player history', () => {
  it('keeps the newest rows, oldest first', async () => {
    db.rows = Array.from({ length: 600 }, (_, i) => row('a', i, hoursAgo(600 - i)));
    const history = await getPlayerHistory('a', 'EU');
    expect(history).toHaveLength(500);
    expect(history[0].rating).toBe(100);
    expect(history.at(-1)!.rating).toBe(599);
  });
});

describe('movers and fallers', () => {
  it('lists only players of a recent sync, biggest change first', async () => {
    const player = (accountId: string, delta_24h: number, extra = {}) =>
      ({ accountId, rating: 8000, delta_24h, region: 'EU', in_top: true, updated_at: hoursAgo(1), ...extra });
    db.rows = [
      player('small', 50), player('big', 200), player('down', -100), player('flat', 0),
      player('dropped', 900, { in_top: false }), player('stale', 900, { updated_at: hoursAgo(30) }),
    ];
    const { movers, fallers } = await getMoversAndFallers('EU');
    expect(movers.map(m => m.accountid)).toEqual(['big', 'small']);
    expect(fallers).toEqual([{ accountid: 'down', diff: -100, rating: 8000 }]);
  });
});

describe('change-only history', () => {
  it('keeps the rating held before the range and draws it up to now', () => {
    const point = (mmr: number, timestamp: number) => ({ mmr, timestamp, date: '' });
    expect(pointsInRange([point(10, 1), point(20, 50)], 30, 100).map(p => [p.mmr, p.timestamp]))
      .toEqual([[10, 30], [20, 50], [20, 100]]);
    expect(pointsInRange([point(10, 1)], 30, 100).map(p => p.mmr)).toEqual([10, 10]);
    expect(computeStats([
      { rating: 100, created_at: hoursAgo(24 * 20) },
      { rating: 160, created_at: hoursAgo(1) },
    ]).gain7d).toBe(60);
  });
});

describe('region slugs', () => {
  it('collapses combinations to "all" and rejects unknown ones', () => {
    expect(parseRegionSlug('us')?.slug).toBe('us');
    expect(parseRegionSlug('eu-us')?.slug).toBe('all');
    expect(parseRegionSlug('eu-eu')?.slug).toBe('eu');
    expect(parseRegionSlug('xx')).toBeNull();
  });
});
