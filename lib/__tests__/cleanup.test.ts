import { describe, it, expect } from 'vitest';
import { cleanupOldRows } from '../../scripts/cleanup.mjs';

const DAY = 24 * 3600_000;

function fakeDb(ages: number[], failDelete = false) {
  const db = { rows: ages.map(d => new Date(Date.now() - d * DAY).toISOString()), deletes: 0 };
  const client = {
    from: () => ({
      select: () => ({ lt: (_: string, cutoff: string) => ({ order: () => ({ limit: async () => ({
        data: db.rows.filter(r => r < cutoff).sort().slice(0, 1).map(created_at => ({ created_at })), error: null }) }) }) }),
      delete: () => ({ lt: async (_: string, bound: string) => {
        if (failDelete) return { error: { message: 'timeout' } };
        db.deletes++; db.rows = db.rows.filter(r => r >= bound); return { error: null };
      } }),
    }),
  };
  return { db, client };
}

describe('cleanupOldRows', () => {
  it('removes everything older than 30 days in small steps and keeps the rest', async () => {
    const { db, client } = fakeDb([90, 60, 31, 29, 1]);
    await cleanupOldRows(client);
    expect(db.rows).toHaveLength(2);
    expect(db.deletes).toBeGreaterThan(1);
  });

  it('stops on a delete error', async () => {
    const { db, client } = fakeDb([90], true);
    await cleanupOldRows(client);
    expect(db.rows).toHaveLength(1);
  });
});
