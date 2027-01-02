import { describe, it, expect } from 'vitest';
import { formatXAxisDate, uniqueTicks, mmrTicks } from '../chartUtils';

describe('chart axis labels', () => {
  it('names today and yesterday in the chosen language', () => {
    expect(formatXAxisDate(Date.now(), '7d', 'it-IT')).toBe('Oggi');
    expect(formatXAxisDate(Date.now() - 24 * 60 * 60 * 1000, '7d', 'en-US')).toBe('Yesterday');
  });

  it('keeps the first timestamp of each label', () => {
    expect(uniqueTicks([1, 2, 11, 12], ts => String(Math.floor(ts / 10)))).toEqual([1, 11]);
  });
});

describe('mmrTicks', () => {
  it('returns round ticks that enclose the ratings', () => {
    expect(mmrTicks([19623, 20047])).toEqual([19500, 19750, 20000, 20250]);
    expect(mmrTicks([11200, 11200])).toEqual([11150, 11200, 11250]);
    expect(mmrTicks([7000, 20000]).length).toBeLessThanOrEqual(6);
    expect(mmrTicks([])).toEqual([]);
  });
});
