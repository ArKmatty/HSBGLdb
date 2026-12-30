import { describe, it, expect } from 'vitest';
import { mmrThresholds } from '../mmr';
import { patchTitle } from '../home';

describe('mmrThresholds', () => {
  it('reads each rank, covers gaps and leaves positions past the end empty', () => {
    // Rank 10 is missing (a name stored once), and the list is unsorted
    const players = Array.from({ length: 60 }, (_, i) => ({ rank: i + 1, rating: 1000 - i, updated_at: `2026-12-${i < 30 ? '01' : '02'}` }))
      .filter(p => p.rank !== 10).reverse();
    expect(mmrThresholds(players)).toEqual({ values: [1000, 990, 951, null, null, null], updatedAt: '2026-12-02' });
    expect(mmrThresholds([]).updatedAt).toBeNull();
  });
});

describe('patchTitle', () => {
  it('names Battlegrounds, drops the update tag and adds the site only when short', () => {
    expect(patchTitle('[Updated 9/29/2026] 36.6 Patch Notes')).toBe('Battlegrounds 36.6 Patch Notes | HSBGLdb');
    const long = 'Patch 37.2 Is Now Live: Battlegrounds Season 15, New Event, and More!';
    expect(patchTitle(long)).toBe(long);
  });
});
