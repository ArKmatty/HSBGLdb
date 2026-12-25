import { describe, expect, it, vi } from 'vitest';

const rows = vi.hoisted(() => [
  { accountId: 'Ana', rating: 9000, rating_24h: 9000, region: 'EU' },
  { accountId: 'Ana', rating: 8000, rating_24h: 7000, region: 'US' },
  { accountId: 'Bo', rating: 7000, rating_24h: null, region: 'AP' },
]);

vi.mock('@/lib/supabase', () => {
  const query = { select: () => query, in: () => query, eq: () => query, gte: () => query, order: async () => ({ data: rows, error: null }) };
  return { supabaseAdmin: { from: () => query } };
});
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

import { getWatchlistStats } from '@/app/actions/player';

describe('getWatchlistStats', () => {
  it('keeps the best region per name and tells "no change" from "unknown"', async () => {
    const result = await getWatchlistStats(['Ana', 'Bo']);
    expect(result.data).toEqual([
      { name: 'Ana', rating: 9000, delta: 0, region: 'EU' },
      { name: 'Bo', rating: 7000, delta: null, region: 'AP' },
    ]);
  });
});
