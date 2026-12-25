import { beforeEach, describe, expect, it } from 'vitest';
import { addRecent, readRecent, removeRecent } from '../recentSearches';

describe('recent searches', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the newest five, without duplicates', () => {
    ['a', 'b', 'c', 'd', 'e', 'f', 'C'].forEach(addRecent);
    expect(readRecent()).toEqual(['C', 'f', 'e', 'd', 'b']);
    removeRecent('f');
    expect(readRecent()).toEqual(['C', 'e', 'd', 'b']);
  });

  it('ignores a corrupt or foreign stored value', () => {
    localStorage.setItem('recentSearches', '{"x":1}');
    expect(readRecent()).toEqual([]);
    localStorage.setItem('recentSearches', 'not json');
    expect(readRecent()).toEqual([]);
  });
});
