import { describe, it, expect } from 'vitest';
import { formatXAxisDate, uniqueTicks } from '../chartUtils';

describe('chart axis labels', () => {
  it('names today and yesterday in the chosen language', () => {
    expect(formatXAxisDate(Date.now(), '7d', 'it-IT')).toBe('Oggi');
    expect(formatXAxisDate(Date.now() - 24 * 60 * 60 * 1000, '7d', 'en-US')).toBe('Yesterday');
  });

  it('keeps the first timestamp of each label', () => {
    expect(uniqueTicks([1, 2, 11, 12], ts => String(Math.floor(ts / 10)))).toEqual([1, 11]);
  });
});
