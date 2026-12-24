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
      order: (k: string, o: { ascending: boolean }) => {
        out.sort((a, b) => String(a[k]).localeCompare(String(b[k])) * (o.ascending ? 1 : -1));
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
  it('compares only the first and last sync of the last 24h', async () => {
    const [old, first, mid, last] = [hoursAgo(30), hoursAgo(20), hoursAgo(10), hoursAgo(1)];
    db.rows = [
      row('up', 1, old),
      row('up', 8000, first), row('down', 9000, first), row('gone', 7000, first),
      row('up', 100, mid),
      row('up', 8200, last), row('down', 8900, last), row('new', 9999, last),
    ];
    const { movers, fallers } = await getMoversAndFallers('EU');
    expect(movers).toEqual([{ accountid: 'up', diff: 200, rating: 8200 }]);
    expect(fallers).toEqual([{ accountid: 'down', diff: -100, rating: 8900 }]);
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
